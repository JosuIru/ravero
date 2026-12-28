/**
 * AUTO-MIGRATED: ensureAutoDjDrumSeedPattern (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 2 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('ensure-drum-seed') : Math.random());

  // LA BATERÍA DE LA CARA LLEGA A LOS CLIPS (2026-09-25, medido en directo con las tres caras de
  // art-pop: las tres sonaban con el MISMO bombo, la base genérica de fusión). La cara imponía su
  // variante con applyAutoComposerSongDrumVariantNow, que escribe la rejilla viva — y en cada paso
  // syncMixerPatternsFromArrangement la volvía a copiar del patrón del CLIP de batería, sembrado aquí
  // con la base del género. Así que ninguna `drumVariant` de fusión sonaba en directo (el arnés, que
  // no reproduce, sí la veía). Ahora, si la cara del género vivo impone batería, la semilla del clip
  // ES su variante, siempre (no solo cuando el patrón está vacío).
  function varianteDeLaCara(genero, pista, campo) {
    const receta = state.autoComposerSongRecipe;
    if (!receta || !receta[campo] || String(receta.genre || '').toLowerCase() !== genero) return null;
    const variante = ((window.GENRE_PATTERN_VARIATIONS || {})[genero] || {})[receta[campo]]
      || ((window.BAND_DRUM_VARIANTS || {})[genero] || {})[receta[campo]];
    return (variante && Array.isArray(variante[pista])) ? { nombre: receta[campo], pasos: variante[pista] } : null;
  }
  function ritmoPrestadoReal(genero, pista) {
    return genero === 'fusion' && window.CruceDeFusion?.pasosDelRitmoPrestado ? window.CruceDeFusion.pasosDelRitmoPrestado(pista) : null;
  }
  function escribirPatronDeLaCara(trackId, patternId, pasos) {
    ensureTrackPatternState(trackId, patternId);
    const patron = (state.patternBank?.[trackId] || [])[patternId];
    if (!patron || !Array.isArray(patron.steps)) return false;
    patron.steps = patron.steps.map((valor, paso) => (pasos[paso % pasos.length] ? 1 : 0));
    return true;
  }
  // La batería de las secciones ALTAS de la cara (`drumVariantAlta`, la balada que crece) vive en su propio
  // patrón del banco, reconocible por el nombre; el sembrado de clips lo pone en los compases altos.
  // EL PATRÓN ALTO SOLO LO ESCRIBE ESTA SEMILLA (2026-11-01, indus-jungle: «se ha pasado a jungle»). Mientras suena lo alto
  // es el seleccionado y el del clip activo, y cualquier escritura de la rejilla viva —la variante de la canción, una
  // transición— lo pisaba: medido, `cara-alta:marchaIndustrial` con el break roto dentro y el 4×4 sin sonar nunca.
  const esPatronAlto = (patron) => /^cara-alta:\S+$/.test(String(patron?.name || ''));
  function patronAltoDeLaCara(trackId) {
    const pista = String(trackId || '').toLowerCase();
    const genero = String(state.autoComposerGenre || '').toLowerCase();
    const alta = varianteDeLaCara(genero, pista, 'drumVariantAlta');
    if (!alta) return null;
    const nombre = `cara-alta:${alta.nombre}`;
    const patrones = state.patternBank?.[trackId] || [];
    let indice = patrones.findIndex((patron) => patron && patron.name === nombre);
    if (indice < 0) {
      if (patrones.length >= (Number(window.MAX_PATTERNS_PER_TRACK) || 16)) return null;
      indice = patrones.length;
      ensureTrackPatternState(trackId, indice);
      state.patternBank[trackId][indice].name = nombre;
    }
    return escribirPatronDeLaCara(trackId, indice, alta.pasos) ? indice : null;
  }

  function ensureAutoDjDrumSeedPattern(trackId, patternId, intensity = 0.58) {
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no generar
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return patternId;
  
    const genre = String(state.autoComposerGenre || "house").toLowerCase();
    const track = String(trackId || "").toLowerCase();
  
    if (!["kick", "snare", "hihat", "clap"].includes(track)) {
      return patternId;
    }
  
    let nextPatternId = Math.max(0, Math.floor(Number(patternId) || 0));
    if (esPatronAlto(state.patternBank?.[trackId]?.[nextPatternId])) nextPatternId = 0;   // la base nunca se siembra sobre el patrón alto
    // EL RITMO PRESTADO DEL CRUCE, DE VERDAD (2026-10-19, cruce-de-fusion.js): charles y palmada del patrón
    // real del género prestado, por encima de la variante de la cara (que antes lo tapaba en casi todas).
    const prestado = ritmoPrestadoReal(genre, track);
    if (prestado && escribirPatronDeLaCara(trackId, nextPatternId, prestado)) return nextPatternId;
    const deLaCara = varianteDeLaCara(genre, track, 'drumVariant');
    if (deLaCara && escribirPatronDeLaCara(trackId, nextPatternId, deLaCara.pasos)) return nextPatternId;
    const density = getAutoDjPatternDensity(trackId, nextPatternId);
  
    // Si ya tiene contenido suficiente, usar el patrón existente
    if (density >= 0.1) return nextPatternId;
  
    // Generar patrón basado en género
    ensureTrackPatternState(trackId, nextPatternId);
    const patterns = state.patternBank?.[trackId];
    const safePatternId = Math.max(0, Math.min((patterns?.length || 1) - 1, nextPatternId));
    const pattern = patterns?.[safePatternId];
  
    if (!pattern || !Array.isArray(pattern.steps)) return nextPatternId;
  
    // Patrones de batería por género y track
    const drumPatterns = {
      // House/Techno: 4 on the floor
      house: {
        kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        hihat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1]
      },
      techno: {
        kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      },
      hardtechno: {
        kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
        snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
        hihat: [1,1,1,0, 1,1,1,0, 1,1,1,0, 1,1,1,1],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      },
      industrial: {
        kick: [1,0,0,1, 1,0,0,0, 1,0,1,0, 1,0,0,0],
        snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0],
        hihat: [1,0,1,1, 1,0,0,1, 1,0,1,1, 1,0,0,1],
        clap: [0,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0]
      },
      minimal: {
        kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
        snare: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
        hihat: [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
        clap: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0]
      },
      acid: {
        kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        hihat: [0,1,1,0, 0,1,1,0, 0,1,1,0, 0,1,1,0],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      },
      // Hip hop / Trap: syncopated
      hiphop: {
        kick: [1,0,0,1, 0,0,1,0, 0,0,1,0, 0,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
        hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      },
      trap: {
        kick: [1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
        clap: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0]
      },
      // Rock/Metal: driving beat
      rock: {
        kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
        clap: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0]
      },
      metal: {
        kick: [1,1,0,1, 1,0,1,1, 1,1,0,1, 1,0,1,1],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        hihat: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      },
      // DnB: breakbeat
      dnb: {
        kick: [1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,0],
        snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,0],
        hihat: [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,1,1],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,1,0]
      },
      dubstep: {
        kick: [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        hihat: [1,0,0,1, 1,0,1,0, 1,0,0,1, 1,0,1,0],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1]
      },
      breakbeat: {
        kick: [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,0],
        snare: [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0],
        hihat: [1,0,1,0, 1,1,0,1, 1,0,1,0, 1,1,0,1],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,1,0]
      },
      // Etéreos: SIN rejilla — un latido de kick y un soplo de hihat como mucho.
      // Antes caían al default con clap en backbeat ("el clap demasiado continuado
      // y evidente" en ingravidez — música rota sin continuidad evidente).
      // Ingravidez: NADA — cualquier golpe periódico ancla el género.
      silence: {
        kick: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
        snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
        hihat: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
        clap: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0]
      },
      ambient: {
        kick: [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
        snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
        hihat: [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,0],
        clap: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0]
      },
      // Big beat: el break gordo con kick sincopado Y hat a contratiempo.
      bigbeat: {
        kick: [1,0,0,0, 0,0,1,0, 1,0,1,0, 0,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
        hihat: [0,0,1,0, 0,0,1,1, 0,0,1,0, 0,1,1,0],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      },
      // Funk bailable: kick en el 1 y la síncopa del "e", hat a contratiempo abierto.
      funkdance: {
        kick: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,1,0, 1,0,0,0],
        hihat: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,1],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      },
      // Default: básico
      default: {
        kick: [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
        snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        hihat: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
        clap: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
      }
    };
  
    // Encontrar el patrón correcto según el género
    let genreKey = "default";
    // FUSIÓN (oído 08-26 "no es muy bailona"): caía al default (kick 1 y 9, hat plano,
    // cero contratiempo). El patrón de batería es la MITAD del baile: lo elige la cara,
    // como ya hacen el kit, el bajo y el arp.
    if (genre === "fusion") {
      const recetaRitmo = (typeof window.getActiveSongRecipe === "function")
        ? window.getActiveSongRecipe() : null;
      // PATRÓN HÍBRIDO (oído 08-26 "¿tendría que ir cambiando o ser una fusión?"): ambas.
      // Cambia por cara Y, con voz invitada, el ritmo también fusiona: kick/snare de la
      // cara principal (el esqueleto) + hihat/clap de la cara INVITADA (el acento) —
      // el 4/4 de la máquina con el contratiempo funk encima, o el break con hat recto.
      const caraInvitadaRitmo = (/^(hihat|clap)$/.test(track) && recetaRitmo && recetaRitmo.caraInvitada)
        ? String(recetaRitmo.caraInvitada) : "";
      const caraRitmo = (caraInvitadaRitmo && recetaRitmo.caraInvitadaSub)
        ? String(recetaRitmo.caraInvitadaSub)
        : String(recetaRitmo?.subgenre || "");
      if (/^(bigbeat|rabia|fundamental|flamenca|balcan)$/.test(caraRitmo)) genreKey = "bigbeat";
      else if (/^(ragga)$/.test(caraRitmo)) genreKey = "dnb";              // ragga-jungle
      else if (/^(celta)$/.test(caraRitmo)) genreKey = "house";            // el 4/4 del ceilidh-rave
      else if (/^(arabe)$/.test(caraRitmo)) genreKey = "hiphop";           // beat pesado bajo el maqam
      else if (/^(clasica)$/.test(caraRitmo)) genreKey = "minimal";        // pulso escaso
      else if (/^(psicobeat)$/.test(caraRitmo)) genreKey = "acid";          // la línea ácida pide su hat
      else if (/^(indusjungle|digitalduro)$/.test(caraRitmo)) genreKey = "dnb";
      else if (/^(hardtek|raiztribal)$/.test(caraRitmo)) genreKey = "hardtechno";
      else if (/^(ebm)$/.test(caraRitmo)) genreKey = "industrial";        // el kick sincopado de chapa
      else if (/^(rave|darkpop)$/.test(caraRitmo)) genreKey = "techno";   // rave melódico / synthpop frío: 4/4 con hat denso
      else if (/^(electrofrances|sintenocturno|cine|indietronica)$/.test(caraRitmo)) genreKey = "house"; // indietronica: máquina pop de indie electrónico, no el funkdance del bando banda
      else if (/^(trip|dublento)$/.test(caraRitmo)) genreKey = "hiphop";
      else if (/^(art)$/.test(caraRitmo)) genreKey = "breakbeat";   // art-pop: beat crujiente que empuja, no boom-bap
      else if (/^(andina|campanasprog)$/.test(caraRitmo)) genreKey = "ambient";
      else genreKey = "funkdance"; // funk/latina (bando banda) — el bando banda BAILA
      // COLOR RÍTMICO DEL CRUCE (2026-09-10): el charles y la palmada vienen de un tercer
      // género (CruceDeFusion) sobre el esqueleto kick/caja de la base.
      const ritmoPrestado = recetaRitmo && String(recetaRitmo.ritmoPrestado || "");
      if (/^(hihat|clap)$/.test(track) && ritmoPrestado && drumPatterns[ritmoPrestado]) genreKey = ritmoPrestado;
    }
    else if (/(ambient|newage|chillout)/.test(genre)) genreKey = "ambient";
    else if (/(ingravidez)/.test(genre)) genreKey = "silence";
    else if (/(house|edm)/.test(genre)) genreKey = "house";
    else if (/(hardtechno)/.test(genre)) genreKey = "hardtechno";
    else if (/(industrial)/.test(genre)) genreKey = "industrial";
    else if (/(minimal)/.test(genre)) genreKey = "minimal";
    else if (/(acid)/.test(genre)) genreKey = "acid";
    else if (/(techno)/.test(genre)) genreKey = "techno";
    else if (/(hiphop|afrobeats|reggaeton)/.test(genre)) genreKey = "hiphop";
    else if (/(trap|drill)/.test(genre)) genreKey = "trap";
    else if (/(rock|punk|hardrock)/.test(genre)) genreKey = "rock";
    else if (/(metal)/.test(genre)) genreKey = "metal";
    else if (/(dubstep)/.test(genre)) genreKey = "dubstep";
    else if (/(breakbeat)/.test(genre)) genreKey = "breakbeat";
    else if (/(dnb|drumandbass|jungle|raggamuffin)/.test(genre)) genreKey = "dnb";
    // CENSO 08-26 (la trampa de fusión, en general): estos géneros no estaban en
    // ninguna rama y caían al default cojo (kick en 1 y 9, hat plano) al sembrar.
    else if (/(trance|goa|psy)/.test(genre)) genreKey = "house";        // 4/4 con hat a contratiempo
    else if (/(synthwave|dark)/.test(genre)) genreKey = "house";
    else if (/(gabber|hardcore)/.test(genre)) genreKey = "hardtechno";
    else if (/(garage|disco|electro)/.test(genre)) genreKey = "house";
    else if (/(lofi|chillout|triphop)/.test(genre)) genreKey = "hiphop";
  
    // LO QUE EL GÉNERO NO TIENE, LA SEMILLA NO LO INVENTA (2026-10-28, country outlaw: «no me acaba de sonar
    // bien»). Country no tiene fila en esta tabla y caía a `default`, que trae PALMADA en 2 y 4; la banda escribe
    // bombo, caja y charles cada compás pero nunca toca la palmada, así que la del default sonaba toda la canción
    // —sintética, porque el kit rock no tiene muestra de clap— a velocidad 1: 49 palmadas en 20 s de balada, y
    // el bus de batería 15 dB más brillante en 8 kHz que el de rock con el mismo kit. El patrón del GÉNERO
    // (AUTO_COMPOSER_GENRE_PATTERNS, «cero palmas» escrito el 09-07) ya lo decía; la misma regla que el
    // modificador de sección aplica desde esa fecha: una fila toda a cero es una decisión, no un hueco.
    const filaDelGenero = (typeof AUTO_COMPOSER_GENRE_PATTERNS !== 'undefined' && AUTO_COMPOSER_GENRE_PATTERNS[genre])
      ? AUTO_COMPOSER_GENRE_PATTERNS[genre][track] : null;
    const generoSinEstaPista = Array.isArray(filaDelGenero) && filaDelGenero.length > 0 && filaDelGenero.every((valor) => !valor);
    const basePattern = generoSinEstaPista
      ? filaDelGenero.map(() => 0)
      : (drumPatterns[genreKey]?.[track] || drumPatterns.default[track]);

    if (!basePattern) return nextPatternId;
  
    // EN LA FAMILIA LENTA NO SE INVENTAN GOLPES (2026-09-21, hallazgo del censo del 08-12
    // rescatado por la arqueología documental). La variación de abajo rellena un paso vacío
    // con probabilidad `intensity * 0,15`, y eso, que en un género de pulso es una humanización
    // barata, en los doce de familia `lento` —ambient, newage, chillout, cinematic, classical,
    // orchestral, medieval, ingravidez, orbita, palimpsesto, bossanova, acustico— destruye lo
    // que el patrón dice a propósito. Medido en agosto: ambient metía caja en 28 de 40
    // resiembras. Ahí el silencio no es un hueco a rellenar, es material compositivo; y en
    // bossanova o medieval el paso vacío es parte de un patrón idiomático que un golpe al azar
    // desdibuja. La firma de género (`AUTO_COMPOSER_GENRE_SIGNATURES`, más abajo) solo protege
    // a los dos de los trece que la tienen declarada: esto cubre al resto por familia, que es
    // la misma clasificación que ya usan el registro negociado y la partitura.
    //
    // QUITAR golpes se sigue permitiendo: abre aire, que es la dirección correcta aquí.
    const familiaDe = window.PartituraDeCancion && window.PartituraDeCancion.familiaDe;
    const esFamiliaLenta = typeof familiaDe === 'function' && familiaDe(genre) === 'lento';
    const sePuedenInventarGolpes = !esFamiliaLenta && !generoSinEstaPista;

    // Aplicar el patrón con variaciones basadas en intensidad
    pattern.steps = basePattern.map((value, idx) => {
      // Variación aleatoria basada en intensidad
      if (value === 0 && sePuedenInventarGolpes && tiradaDelCompas() < intensity * 0.15) {
        return 1; // Añadir golpe extra
      }
      if (value === 1 && tiradaDelCompas() < (1 - intensity) * 0.1) {
        return 0; // Quitar golpe ocasional
      }
      return value;
    });

    // RESPETAR LAS FIRMAS DE GÉNERO también en la RESIEMBRA: este sembrador escribía
    // el patrón (y AÑADÍA golpes aleatorios) ignorando AUTO_COMPOSER_GENRE_SIGNATURES
    // — por eso el clap prohibido de ingravidez volvía una y otra vez. Mismo
    // enforcement que el sampler aprendido: required→1, forbidden→0.
    const signatures = window.AUTO_COMPOSER_GENRE_SIGNATURES || {};
    const trackSignature = signatures[genre] && signatures[genre][track];
    if (trackSignature) {
      if (Array.isArray(trackSignature.required)) {
        for (const stepReq of trackSignature.required) {
          if (stepReq >= 0 && stepReq < pattern.steps.length) pattern.steps[stepReq] = 1;
        }
      }
      if (Array.isArray(trackSignature.forbidden)) {
        for (const stepForb of trackSignature.forbidden) {
          if (stepForb >= 0 && stepForb < pattern.steps.length) pattern.steps[stepForb] = 0;
        }
      }
    }

    return safePatternId;
  }

  window.ensureAutoDjDrumSeedPattern = ensureAutoDjDrumSeedPattern;
  ensureAutoDjDrumSeedPattern.patronAltoDeLaCara = patronAltoDeLaCara;
  ensureAutoDjDrumSeedPattern.esPatronAlto = esPatronAlto;
  ensureAutoDjDrumSeedPattern.varianteDeLaCara = varianteDeLaCara;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] ensureAutoDjDrumSeedPattern cargado');
})();

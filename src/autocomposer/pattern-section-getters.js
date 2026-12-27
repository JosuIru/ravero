// Getters de patrones por género/sección/variación. Migrados del monolito app.js (lote 26).
// Deps globales: arrangementState, AUTO_COMPOSER_GENRE_PATTERNS, PATTERN_SECTION_MODIFIERS,
// GENRE_PATTERN_VARIATIONS, GENRE_GROOVE_MAP, GROOVE_TEMPLATES y funciones globales
// (applyPatternSectionModifier, getActiveArrangementClipForTrack,
// getBestPatternDataForArrangementClip, window.getGrooveForGenre). Consumidos por src/.
(function () {
  "use strict";

  // Patrón activo de una pista según el arrangement (o null si está desactivado/sin clip).
  function getArrangementPatternForTrack(track, absoluteStep) {
    if (!arrangementState || !arrangementState.enabled) return null;

    const activeClip = getActiveArrangementClipForTrack(track, absoluteStep);

    if (!activeClip) return null;
    const pattern = getBestPatternDataForArrangementClip(activeClip);
    return pattern ? (pattern.steps || pattern) : null;
  }

  // Patrones base del género con los modificadores de la sección aplicados.
  function getPatternsForSection(genreKey, section) {
    // VARIANTE POR CANCIÓN: si el reroll eligió una variante de batería para este tema
    // (song-drum-variant.js), los cambios de sección parten de ELLA — si no, la base
    // fija de siempre. Sin esto la variante moriría en el primer cambio de sección.
    const songVariantPatterns = (typeof window.getAutoComposerSongDrumPatterns === "function")
      ? window.getAutoComposerSongDrumPatterns(genreKey, section)
      : null;
    // EL BEAT DE LA RECETA, POR FIN CONSUMIDO (2026-08-14, oído: "techno pobre, poco
    // machacón"). getMixerBasePatternForPreset lleva desde su autoría con los beats
    // CURADOS por cara de canción (technoMinimal/technoBerghain/technoIndustrial/
    // deepHouse/disco… con sus hats densos de club) — y CERO llamadores: el patrón
    // maestro del repo, la tabla mimada que nadie lee. Ahora, si la receta activa
    // declara una progresión con beat curado, ese beat es la BASE (los modificadores
    // de sección y la variante por canción siguen mandando encima). technoDark no
    // tiene patrón propio → Berghain, que es su oscuro.
    let recipePatterns = null;
    if (!songVariantPatterns
        && window.HarmonyEngine && typeof window.HarmonyEngine.getMixerBasePatternForPreset === "function") {
      const progReceta = String(window.state?.autoComposerSongRecipe?.progression || "");
      const ALIAS_BEAT = { technoDark: "technoBerghain", industrial: "technoIndustrial" };
      const claveBeat = ALIAS_BEAT[progReceta] || progReceta;
      try {
        const beatCurado = claveBeat ? window.HarmonyEngine.getMixerBasePatternForPreset(claveBeat) : null;
        if (beatCurado && Array.isArray(beatCurado.kick)) {
          recipePatterns = Object.assign({}, AUTO_COMPOSER_GENRE_PATTERNS[genreKey] || AUTO_COMPOSER_GENRE_PATTERNS.mixed, beatCurado);
        }
      } catch (e) { recipePatterns = null; }
    }
    let basePatterns = songVariantPatterns || recipePatterns
      || AUTO_COMPOSER_GENRE_PATTERNS[genreKey] || AUTO_COMPOSER_GENRE_PATTERNS.mixed;
    const sectionModifiers = PATTERN_SECTION_MODIFIERS[section] || PATTERN_SECTION_MODIFIERS.drop;

    // FUSIÓN: EL BAJO CAMBIA DE GESTO CON LA CARA (2026-08-26, oído repetido del usuario:
    // "está todo el rato el bajo de cuerda sonando igual"). El patrón del género era UNA
    // línea fija de 16 pasos — mismo ritmo compás tras compás, canción tras canción, sin
    // un silencio. Con la rejilla viva (08-25) estos pasos SON donde suenan las notas,
    // así que la tabla por cara cambia el gesto entero: big-beat riff con hueco, rave
    // pulso a negras, dub cinematográfico a half-time que respira, indie-pop de pocket ligero… La cara
    // fundacional (funk) conserva la síncopa del género.
    let bassBase = basePatterns.bass;
    if (genreKey === 'fusion') {
      const BAJO_POR_CARA_FUSION = {
        bigbeat: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],   // riff sparse con aire
        rave:    [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],   // pulso a negras bajo el arp
        art:     [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],   // escaso, deja hueco a la voz
        darkpop: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],   // ostinato frío
        cine:    [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // ostinato de acción
        dublento:     [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],   // half-time dub: peso y AIRE
        indietronica:   [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],   // pocket ligero indie
        // Tanda 2 (2026-08-26): las 11 caras que quedaron sin patrón caían a la síncopa
        // fija del género — con el fallback de estilo 'rock' encima, la raíz martillada.
        trip:        [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],   // dub lento: peso y respuesta
        psicobeat:     [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // rodante big beat
        latina:      [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0],   // cumbia sincopada
        indusjungle: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],   // con el bombo de la pisada
        hardtek:     [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],   // rumble a contratiempo del kick 4/4
        flamenca:    [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],   // la síncopa de la rumba
        arabe:       [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],   // sub escaso bajo el maqam
        celta:       [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0],   // el galope del reel
        balcan:      [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // el empuje čoček
        clasica:     [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],   // pedal mínimo
        ragga:       [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],   // el one-drop digital
        fundamental: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],   // beat duro espacioso
        digitalduro:         [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],   // corcheas sin tregua
        ebm:         [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],   // la secuencia marcial
        campanasprog:    [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],   // sereno bajo el ostinato
        electrofrances:     [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],   // funk comprimido
        sintenocturno:    [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],   // motorik outrun
        andina:      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],   // apenas presente
        // Las dos caras de banda (2026-08-30): el bajo de una banda no hace de sub, hace
        // de bajista — sigue al riff en rabia, y camina con el skank en punkreggae.
        rabia:        [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],   // pegado al riff
        punkreggae:       [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // caminante de garaje
      };
      const caraBajo = String(window.state?.autoComposerSongRecipe?.subgenre || '').toLowerCase();
      if (BAJO_POR_CARA_FUSION[caraBajo]) bassBase = BAJO_POR_CARA_FUSION[caraBajo];
    }

    // ── EL MISMO MECANISMO, PARA TODAS LAS FAMILIAS (2026-08-30) ──────────────────────
    // La tabla de arriba le dio a fusión lo que ninguna otra familia tenía: un GESTO
    // rítmico propio por cara. Y es lo que de verdad separa un subgénero de otro — el
    // dembow del perreo, el galope del thrash, el shuffle del delta blues, el caminante
    // del motown. Sin esto, doce familias recién ampliadas tenían caras que solo se
    // distinguían por tempo y progresión: nombres distintos, mismo bajo.
    // Se indexa por NOMBRE de cara (fusión usa `subgenre` porque allí el nombre y el
    // subgénero divergen; aquí el nombre es lo distintivo). Solo pisa el patrón del género
    // cuando la cara tiene entrada: quien no está, conserva el suyo de siempre.
    if (genreKey !== 'fusion') {
      const BAJO_POR_CARA = {
        // ── MINIMAL: la escasez es el estilo; lo que cambia es DÓNDE cae el peso
        'dub-techno':  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],   // pedal cada media: solo peso y eco
        clicks:        [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0],   // puntitos desperdigados
        'groove-loop': [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],   // loop que respira, con pocket
        // ── METAL: el bajo va PEGADO al riff, y el riff define el subestilo
        'black-metal': [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],   // tremolo: el muro sin un solo hueco
        'prog-metal':  [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0],   // acentos desplazados: el compás impar
        'melodic-death':[1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],  // corcheas continuas bajo la armonía
        // ── PUNK
        buzzsaw:       [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],   // corcheas de punk de tres acordes, sin respirar
        'skate-punk':  [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],   // corcheas a toda velocidad
        'post-punk':   [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],   // el bajo ES la melodía: figura propia
        // ── HOUSE
        'uk-garage':   [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],   // el swing saltarín del 2-step
        'disco-house': [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],   // el octavado de disco
        'soulful-house':[1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],  // caminante con aire gospel
        // ── DISCO (2026-10-29, caras propias). philadelphia, salsoul y funk-chic ya traen el bajo
        // en su esqueleto (philly, palmas, funky de GENRE_PATTERN_VARIATIONS.disco); estas dos no.
        eurodisco:     [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],   // el galope de Munich en semicorcheas (disco de secuenciador)
        cosmica:       [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // octavas en 3+3+2, la órbita lenta
        // ── LOFI (2026-10-29): 2-5 ataques por compás, el bajo sigue al bombo perezoso de su esqueleto
        'boom-bap-lento': [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0], // con el bombo de variantB (0, 6, 9)
        jazzhop:       [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],   // negras de contrabajo, caminando
        'rhodes-nocturno': [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0], // dos apoyos y la anticipación
        'cinta-pianet': [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],  // con el bombo suelto (0, 3, 8, 10)
        lluvia:        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],   // una nota por compás que se deja caer
        'chillhop-guitarra': [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], // pulso de tarde, con hueco
        // ── DEEPHOUSE
        'jazzy-deep':  [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0],   // contrabajo que camina
        organic:       [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],   // pulso de madera, con hueco
        'lofi-deep':   [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],   // escaso y perezoso
        // ── DRILL: el 808 largo, poquísimos golpes y mucho silencio
        'uk-drill':    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],   // dos 808 que se deslizan
        'ny-drill':    [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],   // más seco y más rápido
        'melodic-drill':[1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],  // deja hueco al estribillo
        // ── REGGAETON
        'reggaeton-old':        [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // el dembow, sin discusión
        'reggaeton-pop':     [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],   // dembow aligerado para la voz
        cumbiaton:       [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],   // 808 de trap sobre el patrón
        // ── AFROBEATS
        'afro-house':      [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],   // el log drum y su vacío
        alte:     [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],   // empuje de dancehall
        azonto:      [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0],   // el bajo entrelazado de Ghana
        // ── BLUES
        delta:         [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],   // shuffle de pie y guitarra
        chicago:       [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],   // el bajo eléctrico que empuja
        'jump-blues':  [1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],   // walking de big band, saltarín
        // ── SOUL
        philly:        [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0],   // bajo melódico de soul: no para quieto
        southern:      [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0],   // Stax: crudo y en el pocket
        'neo-soul':    [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],   // arrastrado, detrás del tiempo
        // ── BOSSA
        choro:  [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // el balanceo del surdo
        'violao-voz':  [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],   // apenas dos notas por compás
        tropicalia:    [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],   // bossa con empuje de pop
        // ── ASIANDUB
        'bhangra-dub': [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // el pulso del dhol
        'tabla-step':  [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],   // conversación con la tabla
        'raga-dub':    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],   // casi bordón: dos apoyos
        'tabla-jungle': [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],  // el reese a medio tiempo, con el bombo del break
      };
      const caraNombre = String(window.state?.autoComposerSongRecipe?.name || '').toLowerCase();
      if (BAJO_POR_CARA[caraNombre]) bassBase = BAJO_POR_CARA[caraNombre];
    }

    // ── Y LA BATERÍA TAMBIÉN (2026-08-30) ────────────────────────────────────────────
    // El usuario, con sus referentes delante: "fusion parece un house plano medio ambient,
    // más que un temazo de lo mejor del big beat, el synthpop frío, el french touch, el EBM,
    // el crossover, el reggae roots y el punk" (parafraseado: citaba grupos concretos).
    //
    // Y el motivo estaba a la vista: el bajo cambiaba con la cara desde el 26 de agosto,
    // pero la BATERÍA no. El patrón del género es four-on-the-floor —kick en 0, 4, 8 y
    // 12— y era el mismo en las VEINTISÉIS caras. De los ocho referentes que pide, solo
    // uno (el french touch) toca sobre 4x4: el big beat es BREAKBEAT, el crossover y el punk
    // son backbeat de banda, el reggae roots es one-drop, el EBM es marcha industrial. Con el
    // bombo a negras siempre, cualquiera de esas caras sale sonando a house — que es
    // exactamente la palabra que usó.
    //
    // El groove es lo primero que identifica un estilo, antes que el timbre y antes que la
    // melodía. Aquí cada cara recibe el suyo. Las que NO aparecen (flamenca, árabe,
    // balcán, celta, andina…) se quedan con el 4x4 del género a propósito: su compás lo
    // gobierna su propio director de compás y pisarlo desde aquí sería peor.
    if (genreKey === 'fusion') {
      const BATERIA_POR_CARA_FUSION = {
        // BREAKBEAT (big beat británico): el bombo NO va a negras — cae en el 1 y
        // en el "y" del 3, y la caja contesta en 4 y 12. Es el amen roto que hace que la
        // cabeza se mueva en diagonal en vez de arriba y abajo.
        psicobeat: { kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
          snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          hihat: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1],
          clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
        bigbeat: { kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
          snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          hihat: [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0],
          clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        // DIGITAL HARDCORE / JUNGLE (digital hardcore berlinés): la caja atropella, el bombo
        // aparece donde no lo esperas. Violento a propósito.
        digitalduro: { kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
          snare: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0],
          hihat: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
          clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
        indusjungle: { kick: [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
          snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1],
          hihat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
          clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
        hardtek: { kick: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0],
          snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          hihat: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
          clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
        // EBM (marcha belga de los 80): marcha. El 4x4 aquí SÍ es el idioma, pero seco y mecánico —
        // sin clap gordo, con la caja marcando cada dos tiempos como un martillo.
        ebm: { kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
          snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
          clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        // BANDA (crossover funk metal, punk): backbeat de batería real. El bombo
        // habla con el riff en vez de marcar el pulso, y la caja pega en 2 y 4.
        // Sin esto, un riff de crossover sonaba sobre un bombo de discoteca.
        rabia: { kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
          snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
          clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        punkreggae: { kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
          snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
          clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        // REGGAE (roots jamaicano): ONE-DROP. El uno está VACÍO —esa es toda la gracia— y el
        // peso cae en el 3, bombo y caja juntos. Es lo más lejos que hay del four-on-floor.
        ragga: { kick: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
          snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
          hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
          clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        // ELECTRÓNICA FRÍA (synthpop frío sueco): tribal y hueco, con el tom hablando más que la caja.
        darkpop: { kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
          snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
          hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1],
          clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        // FRENCH TOUCH (filtro house, French electro, outrun): aquí el 4x4 es el idioma, con el
        // clap gordo del filtro y el hat abierto en las "y".
        electrofrances: { kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
          snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          hihat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
          clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
        // HALF-TIME (dub cinematográfico, trip-hop, cine): el compás se estira, el peso llega tarde.
        dublento: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
          snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
          hihat: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
          clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        trip: { kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
          hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
          clap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      };
      const caraBateria = String(window.state?.autoComposerSongRecipe?.subgenre || '').toLowerCase();
      const kitDeLaCara = BATERIA_POR_CARA_FUSION[caraBateria];
      if (kitDeLaCara) basePatterns = Object.assign({}, basePatterns, kitDeLaCara);
    }

    return {
      kick: applyPatternSectionModifier(basePatterns.kick, sectionModifiers.kick),
      snare: applyPatternSectionModifier(basePatterns.snare, sectionModifiers.snare),
      hihat: applyPatternSectionModifier(basePatterns.hihat, sectionModifiers.hihat),
      clap: applyPatternSectionModifier(basePatterns.clap, sectionModifiers.clap),
      bass: applyPatternSectionModifier(bassBase, sectionModifiers.bass),
    };
  }

  // Variación de patrón de un género (fallback a variantA / null).
  function getPatternVariation(genre, variant = "variantA") {
    const variations = GENRE_PATTERN_VARIATIONS[genre];
    if (!variations) return null;
    return variations[variant] || variations.variantA || null;
  }

  // Plantilla de groove del género: prefiere el groove APRENDIDO (getGrooveForGenre,
  // drums-rhythm.js) y cae a las plantillas a mano.
  function getGrooveTemplate(genreKey) {
    if (typeof window.getGrooveForGenre === "function") {
      return window.getGrooveForGenre(genreKey);
    }
    const templateName = GENRE_GROOVE_MAP[genreKey] || "straight";
    return GROOVE_TEMPLATES[templateName] || GROOVE_TEMPLATES.straight;
  }

  window.getArrangementPatternForTrack = getArrangementPatternForTrack;
  window.getPatternsForSection = getPatternsForSection;
  window.getPatternVariation = getPatternVariation;
  window.getGrooveTemplate = getGrooveTemplate;
})();

/**
 * AUTO-COMPOSER — Variante de batería POR CANCIÓN (SONG_DRUM_VARIANT)
 *
 * Auditoría 2026-07-02 "las canciones se parecen": el esqueleto kick/snare era UNO
 * por género para siempre (AUTO_COMPOSER_GENRE_PATTERNS se aplica al cambiar de
 * género y nada lo re-elige por canción; la variación por canción existente solo
 * rota el hihat). GENRE_PATTERN_VARIATIONS existía pero estaba MUERTA (su único
 * caller le pasaba argumentos de otra firma → no-op silencioso). Este módulo la
 * revive como pool por canción:
 *
 *  - En cada reroll de canción se elige determinista (género, contador de canción)
 *    entre { base, ...variantes } — mismo patrón mulberry32/hashSeed que el groove
 *    de hihat, así toda la identidad rítmica de la canción sale de la misma semilla.
 *  - getPatternsForSection parte de la variante elegida (en vez de la base fija) →
 *    los cambios de sección conservan la variante toda la canción.
 *  - Los géneros SIN entrada en GENRE_PATTERN_VARIATIONS no cambian nada (pool=1):
 *    verja idiomática natural (reggae/ska/jazz/salsa... siguen con su idiom-rewriter;
 *    banda sigue con BandComposer).
 *
 * Flag: window.SONG_DRUM_VARIANT (default ON, opt-out === false).
 */
(function() {
  'use strict';

  function getVariantTable(genreKey) {
    const table = window.GENRE_PATTERN_VARIATIONS
      || (typeof GENRE_PATTERN_VARIATIONS !== 'undefined' ? GENRE_PATTERN_VARIATIONS : null);
    const clave = String(genreKey || '').toLowerCase();
    const entry = (table && typeof table === 'object') ? table[clave] : null;
    // Variantes de BANDA (variedad 07-19): los géneros de banda no pasan por
    // GENRE_PATTERN_VARIATIONS (su batería la escribe BandComposer) — sus variantes
    // viven en BAND_DRUM_VARIANTS y se fusionan aquí para que el sorteo las vea.
    const bandEntry = (window.BAND_DRUM_VARIANTS && typeof window.BAND_DRUM_VARIANTS === 'object')
      ? window.BAND_DRUM_VARIANTS[clave] : null;
    // ÓRBITA (caza sin-lector 08-28): su despensa entra SOLO con el modo activo — la
    // ingravidez pura no sortea percusión (sigue flotando por diseño).
    const orbitaEntry = (clave === 'ingravidez'
      && typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()
      && window.ORBITA_DRUM_VARIANTS) ? window.ORBITA_DRUM_VARIANTS : null;
    if (!entry && !bandEntry && !orbitaEntry) return null;
    return { ...(entry || {}), ...(bandEntry || {}), ...(orbitaEntry || {}) };
  }

  /** Elige la variante de batería de ESTA canción. Llamar desde el reroll. */
  function pickAutoComposerSongDrumVariant(genreKey, songCounter) {
    const state = window.state || {};
    const genre = String(genreKey || state.autoComposerGenre || 'mixed').toLowerCase();
    if (window.SONG_DRUM_VARIANT === false) {
      state.autoComposerSongDrumVariant = 'base';
      state.autoComposerSongDrumVariantGenre = genre;
      return 'base';
    }
    const variants = getVariantTable(genre);
    // Las variantes `soloPorCara` (country sin-bateria) no entran en el sorteo: las impone su cara.
    const pool = ['base'].concat(variants ? Object.keys(variants).filter((clave) => !(variants[clave] && variants[clave].soloPorCara)) : []);
    let pick = 'base';
    if (pool.length > 1) {
      // BOLSA SIN REEMPLAZO (2026-08-25): el sorteo independiente por canción repetía
      // por azar — había ventanas del contador con solo 3 esqueletos distintos en 8
      // canciones (eval:variety cazó una en house, "BASE-REPETIDA" con un pool de 7 sano).
      // Ahora se baraja el pool UNA vez por época (Fisher-Yates con semilla de género y
      // época) y se cicla: las N variantes salen todas antes de repetir ninguna, y sigue
      // siendo determinista por (género, contador).
      const contadorDeCancion = Number(songCounter) || 0;
      let indexInPool;
      if (window.StrudelPatterns
          && typeof window.StrudelPatterns.mulberry32 === 'function'
          && typeof window.StrudelPatterns.hashSeed === 'function') {
        const epoca = Math.floor(contadorDeCancion / pool.length);
        const rng = window.StrudelPatterns.mulberry32(
          window.StrudelPatterns.hashSeed(genre, epoca, 'drum-variant-bag'));
        const bolsa = pool.slice();
        for (let i = bolsa.length - 1; i > 0; i -= 1) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = bolsa[i]; bolsa[i] = bolsa[j]; bolsa[j] = tmp;
        }
        // LA CARA ELIGE SU ESQUELETO (2026-09-09, movimiento 4 del informe: solo el 11 % de las
        // caras declara batería propia, y la batería es la capa que más se oye). La bolsa sigue
        // repartiendo sin repetir; el índice lo pone el NOMBRE DE LA CARA cuando hay una, así dos
        // caras del mismo género no comparten esqueleto. Sin cara, el contador de siempre.
        let indiceEnBolsa = contadorDeCancion;
        const recetaRitmo = state.autoComposerSongRecipe;
          const nombreCaraRitmo = recetaRitmo ? String(recetaRitmo.name || recetaRitmo.subgenre || '') : '';
          if (nombreCaraRitmo) {
            let hr = 0;
            for (let i = 0; i < nombreCaraRitmo.length; i += 1) hr = (Math.imul(hr, 31) + nombreCaraRitmo.charCodeAt(i)) >>> 0;
            indiceEnBolsa = hr;
          }
        pick = bolsa[indiceEnBolsa % bolsa.length];
        indexInPool = pool.indexOf(pick);
      } else {
        indexInPool = contadorDeCancion % pool.length;
        pick = pool[indexInPool];
      }
      // No repetir la variante de la canción anterior si hay donde elegir: la gracia
      // es que DOS canciones seguidas no compartan esqueleto.
      if (pick === state.autoComposerSongDrumVariant && pool.length > 2) {
        pick = pool[(indexInPool + 1) % pool.length];
      }
    }
    state.autoComposerSongDrumVariant = pick;
    state.autoComposerSongDrumVariantGenre = genre;
    return pick;
  }

  /**
   * Patrones base del género CON la variante de la canción fusionada encima
   * (la variante solo sobreescribe las pistas que define). Devuelve null si no
   * hay selección válida para este género → el caller usa su fallback de siempre.
   */
  /**
   * SEGUNDA VARIANTE, LA DE LAS SECCIONES ALTAS (2026-08-30, el usuario: "la base de fusion
   * es como muy igual dentro de una canción, no sorprende mucho… quizás eso le hace plana").
   *
   * Y era literal: la variante se elige UNA vez por canción y ahí se queda. Dentro del tema
   * lo único que cambiaba la batería eran los modificadores de densidad por sección
   * (quitar golpes) y los fills de frontera. O sea, el mismo groove del principio al final,
   * a veces más lleno y a veces más vacío — que es otra manera de decir "plano".
   *
   * En una canción de verdad el groove del estribillo no es el del verso con más cosas: es
   * OTRO. El hat se abre, el bombo cambia de sitio, entra el ride. Aquí se elige una
   * SEGUNDA variante del mismo pool para las secciones altas (build, peak, drop, chorus,
   * final), y la de la canción se queda en las bajas (intro, verso, groove, break, outro).
   * Dos grooves por canción, no seis: con más, el tema se desarma en vez de crecer.
   *
   * Determinista por (género, contador de canción): dos escuchas del mismo tema traen el
   * mismo par, igual que el resto de la identidad rítmica.
   * Knob: window.SONG_DRUM_VARIANT_SECCION = false vuelve a un solo groove por canción.
   */
  function variantePorSeccion(genreKey, seccion) {
    if (window.SONG_DRUM_VARIANT_SECCION === false) return null;
    const state = window.state || {};
    const genre = String(genreKey || '').toLowerCase();
    // LOS HIPNÓTICOS NO CAMBIAN DE GROOVE (2026-08-30, al revisar el alcance). En techno,
    // minimal, hardtechno, gabber, hardcore, acid, psytrance, goa e industrial el loop que
    // NO se mueve es la identidad del género: el cuerpo entra en el bucle precisamente
    // porque no cambia, y meter otro groove en el drop rompe la hipnosis. Es la misma
    // lección que el ostinato de dark con el pad y el riff que loopea en electronic-melody:
    // ahí la repetición no es pobreza, es el efecto. En ellos el drop se construye con lo
    // que ya hay —densidad, capas que entran, filtros—, no cambiando la base.
    const clave = String(genreKey || '').toLowerCase();
    // La lista es la MISMA que la de la cadencia final en chord-moment.js (dark incluido:
    // su ostinato es tan identidad como el de techno) — lo señaló check:gemelas al
    // divergir, y tiene razón: dos listas que dicen "estos géneros viven del loop" deben
    // decir lo mismo.
    if (/^(techno|minimal|hardtechno|gabber|hardcore|acid|psytrance|goa|industrial|dark)$/.test(clave)) return null;
    // …NI LA CARA CUYO GROOVE ES LA CANCIÓN (2026-09-25, art-pop en fusión). La cara de riff pesado lleva el
    // mismo beat pesado de principio a fin; con la segunda variante, su estribillo caía en un
    // esqueleto sorteado (medido: riffsaturado y cuerda-volcanica, el MISMO bombo en el pico). La cara lo declara
    // con `grooveUnico`; las demás caras de fusión siguen cambiando de groove en lo alto.
    const recetaViva = state.autoComposerSongRecipe;
    const esDeEsteGenero = recetaViva && String(recetaViva.genre || '').toLowerCase() === clave;
    const esAlta = /(build|peak|drop|chorus|final)/.test(String(seccion || '').toLowerCase());
    // …Y LA CARA QUE DICE CUÁL ES SU SEGUNDO GROOVE (2026-09-25, la balada que crece): el tramo quieto con
    // un pulso que apenas se oye y lo alto en 4×4 de club. `drumVariantAlta` sustituye al sorteo.
    if (esDeEsteGenero && recetaViva.drumVariantAlta) {
      const tablaDeLaCara = getVariantTable(genre);
      return (esAlta && tablaDeLaCara && tablaDeLaCara[recetaViva.drumVariantAlta]) ? recetaViva.drumVariantAlta : null;
    }
    if (esDeEsteGenero && recetaViva.grooveUnico) return null;
    // …Y LA CARA QUE ELIGE SU BATERÍA (2026-11-12, juez de caras: dubstep riddim pide «charles ≤4» y deep «bombo 1-3»; en el
    // groove lo cumplían y en el pico entraba un esqueleto sorteado). Con `variantesDeBateria`, lo alto toca otra de SU lista
    // (o la misma si no hay otra). Las de `drumVariant` (fusión) siguen con su segundo groove sorteado: se creó para ellas.
    if (esDeEsteGenero && Array.isArray(recetaViva.variantesDeBateria)) {
      if (!esAlta) return null;
      const tablaDeLaCara = getVariantTable(genre) || {};
      const lista = recetaViva.variantesDeBateria.filter((nombre) => tablaDeLaCara[nombre]);
      const actual = String(state.autoComposerSongDrumVariant || '');
      const otra = lista.find((nombre) => nombre !== actual);
      return otra || null;
    }
    if (!esAlta) return null;                       // en las bajas manda la de la canción
    // …Y LA CARA CON FAMILIA SUBE CON UNA HERMANA (2026-10-30, disco): philadelphia caía en lo alto sobre el sorteo general
    // (el charles de palmas en su estribillo). Si su variante tiene hermanas (`hermanaDe`), el segundo groove es otra de
    // ellas: el estribillo cambia de groove sin salir de la cara. Sin hermanas, el sorteo de siempre.
    const familiaDeLaCara = esDeEsteGenero ? familiaDe(genre, recetaViva) : null;
    if (familiaDeLaCara && familiaDeLaCara.length > 1) {
      const otras = familiaDeLaCara.filter((nombre) => nombre !== state.autoComposerSongDrumVariant);
      const contadorDeLaCara = Math.abs(Number(state.autoComposerSongCounter) || 0);
      const indice = window.Semillas ? window.Semillas.indiceEstable(`${genre}|${recetaViva.name}|alta|${contadorDeLaCara}`, otras.length) : contadorDeLaCara % otras.length;
      return otras[indice] || null;
    }
    const variants = getVariantTable(genre);
    // Las `soloPorCara` las impone su cara; no son material para el groove sorteado de lo alto.
    const pool = variants ? Object.keys(variants).filter((nombreVariante) => !(variants[nombreVariante] && variants[nombreVariante].soloPorCara)) : [];
    if (pool.length < 2) return null;               // sin material para una segunda: no se inventa
    const dela = state.autoComposerSongDrumVariant;
    const candidatas = pool.filter((v) => v !== dela);
    if (!candidatas.length) return null;
    const contador = Math.abs(Number(state.autoComposerSongCounter) || 0);
    // Hash entero simple y estable: la pareja de grooves es parte de la canción.
    const mezclado = (contador * 2654435761) >>> 0;
    return candidatas[mezclado % candidatas.length];
  }

  function getAutoComposerSongDrumPatterns(genreKey, seccion) {
    const state = window.state || {};
    const genre = String(genreKey || '').toLowerCase();
    if (window.SONG_DRUM_VARIANT === false) return null;
    let pick = state.autoComposerSongDrumVariant;
    if (state.autoComposerSongDrumVariantGenre !== genre) return null;
    // La sección alta trae su propio groove (ver variantePorSeccion). Si no hay segunda
    // variante disponible, se sigue con la de la canción, que es el comportamiento previo.
    const deLaSeccion = variantePorSeccion(genre, seccion);
    if (deLaSeccion) pick = deLaSeccion;
    if (!pick || pick === 'base') return null;
    const baseTable = window.AUTO_COMPOSER_GENRE_PATTERNS
      || (typeof AUTO_COMPOSER_GENRE_PATTERNS !== 'undefined' ? AUTO_COMPOSER_GENRE_PATTERNS : null);
    if (!baseTable) return null;
    const base = baseTable[genre] || baseTable.mixed;
    const variants = getVariantTable(genre);
    const overlay = variants && variants[pick];
    if (!base || !overlay) return null;
    // EL OVERLAY TIENE QUE APORTAR ALGO (2026-08-30). Las variantes de BANDA tienen otra
    // forma —{ verse: {...}, chorus: {...} }, que consume BandComposer— así que aquí sus
    // `overlay.kick` y compañía son undefined y el resultado sería la base tal cual. Antes
    // eso no pasaba nunca (con pick 'base' se salía por arriba); al elegir una segunda
    // variante por sección sí puede pasar, y devolver un objeto en vez de null tiene
    // consecuencias: `songVariantPatterns` MANDA sobre el beat curado de la receta en
    // getPatternsForSection, así que el drop se quedaría sin él. Si el overlay no define
    // ninguna pista, se devuelve null y todo sigue como estaba.
    if (!overlay.kick && !overlay.snare && !overlay.hihat && !overlay.clap && !overlay.bass) return null;
    return {
      kick: (overlay.kick || base.kick || []).slice(),
      snare: (overlay.snare || base.snare || []).slice(),
      hihat: (overlay.hihat || base.hihat || []).slice(),
      clap: (overlay.clap || base.clap || []).slice(),
      bass: (overlay.bass || base.bass || []).slice(),
      // La apertura del charles viaja con su charles (goa, 12-11); la variante que no la declara no la trae.
      ...(Array.isArray(overlay.hihatOpenness) ? { hihatOpenness: overlay.hihatOpenness.slice() } : {}),
    };
  }

  /**
   * Aplica la variante YA al secuenciador (state.patterns) para que el cambio se
   * oiga desde el primer compás de la canción nueva, sin esperar al siguiente
   * cambio de sección. Solo géneros no-banda (BandComposer gestiona su batería).
   */
  function applyAutoComposerSongDrumVariantNow(genreKey) {
    const state = window.state || {};
    const genre = String(genreKey || state.autoComposerGenre || 'mixed').toLowerCase();
    if (typeof window.isBandGenre === 'function' && window.isBandGenre(genre)) return false;
    const merged = getAutoComposerSongDrumPatterns(genre);
    if (!merged || !state.patterns) return false;
    for (const track of ['kick', 'snare', 'hihat', 'clap', 'bass']) {
      if (!Array.isArray(state.patterns[track]) || !Array.isArray(merged[track])) continue;
      for (let i = 0; i < 16; i += 1) {
        state.patterns[track][i] = merged[track][i] === 1;
      }
      if (typeof window.syncPatternToBank === 'function') window.syncPatternToBank(track);
    }
    return true;
  }

  /**
   * LA CARA QUE TRAE SU GROOVE, A SU MANERA CADA CANCIÓN (2026-10-30, auditoría de caras: philadelphia, salsoul y
   * funk-chic, batería 0,00 entre sus canciones). Una cara con `drumVariant` lo tocaba idéntico siempre; las variantes
   * marcadas `hermanaDe: <esa>` son su familia (otro charles, otra recogida, la palmada doblada, sin salir del idioma).
   * Bolsa sin reemplazo por (género, cara, época), como el sorteo de arriba: la familia entera sale antes de repetir.
   * Sin hermanas, devuelve la de la cara tal cual.
   */
  function varianteDeLaCaraEnLaCancion(genreKey, receta, songCounter) {
    const familia = familiaDe(genreKey, receta);
    if (!familia || familia.length < 2) return receta && receta.drumVariant;
    const contador = Math.abs(Number(songCounter) || 0);
    if (!window.StrudelPatterns || typeof window.StrudelPatterns.hashSeed !== 'function') return familia[contador % familia.length];
    const epoca = Math.floor(contador / familia.length);
    const azar = window.StrudelPatterns.mulberry32(window.StrudelPatterns.hashSeed(String(genreKey || '').toLowerCase() + '|' + String(receta.name || ''), epoca, 'familia-de-la-cara'));
    const bolsa = familia.slice();
    for (let i = bolsa.length - 1; i > 0; i -= 1) {
      const j = Math.floor(azar() * (i + 1));
      const enMano = bolsa[i]; bolsa[i] = bolsa[j]; bolsa[j] = enMano;
    }
    return bolsa[contador % bolsa.length];
  }
  // La variante madre de la cara y sus hermanas. La receta de la canción ya puede llevar una hermana: se sube a la madre.
  function familiaDe(genreKey, receta) {
    const variants = getVariantTable(genreKey);
    const declarada = receta && receta.drumVariant;
    if (!declarada || !variants || !variants[declarada]) return null;
    const madre = variants[declarada].hermanaDe && variants[variants[declarada].hermanaDe] ? variants[declarada].hermanaDe : declarada;
    return [madre].concat(Object.keys(variants).filter((nombre) => variants[nombre] && variants[nombre].hermanaDe === madre));
  }

  pickAutoComposerSongDrumVariant.deLaCara = varianteDeLaCaraEnLaCancion;
  // LA ROTACIÓN DE ESTILO NO PISA LA BATERÍA DE LA CARA (2026-12-04, electro-rage). El AutoDJ rota de estilo al azar en las
  // fronteras de frase y aplica un preset que sustituye la rejilla entera; fusión no tiene fondo de estilos propio y le caía
  // el genérico: en el compás 63 de 132 el dos pasos de la cara se quedaba en un 4×4 con charles a contratiempo hasta el
  // final (medido en el render: 5 dB menos de agudos y 2 de medios en todo lo que viene tras el break). Si la cara declara
  // su batería, esa es la de toda la canción: run-bar lo pregunta aquí antes de permitir la rotación.
  pickAutoComposerSongDrumVariant.laCaraTraeSuBateria = function () {
    const estado = window.state || {};
    const receta = estado.autoComposerSongRecipe;
    return Boolean(receta && String(receta.genre || '').toLowerCase() === String(estado.autoComposerGenre || '').toLowerCase()
      && (receta.drumVariant || Array.isArray(receta.variantesDeBateria)));
  };
  window.pickAutoComposerSongDrumVariant = pickAutoComposerSongDrumVariant;
  window.getAutoComposerSongDrumPatterns = getAutoComposerSongDrumPatterns;
  window.applyAutoComposerSongDrumVariantNow = applyAutoComposerSongDrumVariantNow;
  console.log('[AutoComposer.SongDrumVariant] Modulo cargado');
})();

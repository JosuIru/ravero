/**
 * AUTO-COMPOSER — Reroll de variación por canción.
 *
 * Problema: dentro de un mismo género el AutoDJ sonaba siempre igual (misma
 * tonalidad, misma escala, mismo instrumento lead) y de canción a canción
 * variaba poco — sobre todo en móvil, donde el género queda bloqueado.
 *
 * Solución: al empezar una canción nueva (songCycle), reelegir la "semilla
 * musical" DENTRO del mismo género — escala, tónica e instrumento/preset lead —
 * evitando los últimos usados, y forzar un motivo nuevo. Es un punto discreto
 * (límite de canción), así que no desestabiliza el audio.
 *
 * API: window.rerollAutoComposerSongVariation(genreKey) -> objeto con lo cambiado.
 */
(function() {
  'use strict';

  // El catálogo vive en src/autocomposer/recetas-y-paletas-data.js (2026-09-21). Se recupera
  // con los MISMOS nombres: ninguna regla de aquí abajo cambia.
  const {
    GENRE_LEAD_PALETTE,
    RECIPE_FAMILIES,
    GENRE_RECIPE_FAMILY,
    PAREJAS_INVITADAS,
    VOCES_CRUZADAS,
    CARACTER_POR_VOZ,
  } = window.RecetasYPaletas;
  // Expuesta para la precarga ancha de bancos (genre-transition): la unión de todas
  // las cartas del sorteo de lead es lo que puede llegar a sonar en este género.
  window.GENRE_LEAD_PALETTE = GENRE_LEAD_PALETTE;


  // Las tablas de sub-estilo por canción de la familia dura (hardtechno, industrial,
  // gabber, hardcore) viven en hard-family-variants-data.js, que se carga ANTES que
  // este archivo; aquí se leen por su nombre para no tocar pickHardtechnoVariant.
  const HARD_FAMILY_VARIANTS = window.HARD_FAMILY_VARIANTS;

  // Aplica los flags window.RUMBLE_* en caliente y las capas industriales. setRumbleForGenre
  // (llamado cada compás en run-bar) leerá DRIVE/TONE_HZ del window; PUNCH/SIDECHAIN_AMOUNT
  // los lee triggerKickRumble directo. LENGTH_SEC solo recrea el IR si la cadena aún no se
  // construyó (no es en caliente); se setea igual para canciones futuras / primer arranque.
  function applyHardtechnoVariantRumble(variant) {
    const rumble = variant && variant.rumble;
    if (!rumble) return;
    if (Number.isFinite(rumble.drive)) window.RUMBLE_DRIVE = rumble.drive;
    if (Number.isFinite(rumble.punch)) window.RUMBLE_PUNCH = rumble.punch;
    if (Number.isFinite(rumble.toneHz)) window.RUMBLE_TONE_HZ = rumble.toneHz;
    if (Number.isFinite(rumble.sidechain)) window.RUMBLE_SIDECHAIN_AMOUNT = rumble.sidechain;
    if (Number.isFinite(rumble.lengthSec)) window.RUMBLE_LENGTH_SEC = rumble.lengthSec;
  }

  // Elige una variante de hardtechno (evitando la última) y la fusiona en la receta
  // activa. Devuelve la variante elegida o null si el flag está off / no es hardtechno.
  // Devuelve los flags window.* que tocan las variantes a su DEFAULT (undefined =
  // el motor usa su valor por género). Se llama al salir de hardtechno para que un
  // sub-estilo no contamine el siguiente género (el RUMBLE_DRIVE del casi-gabber
  // pisaría el rumble de industrial/dark al cambiar de género).
  function clearHardtechnoVariantFlags() {
    window.RUMBLE_DRIVE = undefined;
    window.RUMBLE_PUNCH = undefined;
    window.RUMBLE_TONE_HZ = undefined;
    window.RUMBLE_SIDECHAIN_AMOUNT = undefined;
    window.RUMBLE_LENGTH_SEC = undefined;
    window.INDUSTRIAL_TEXTURE_ENABLED = undefined;
    window.INDUSTRIAL_METAL_ENABLED = undefined;
    window.INDUSTRIAL_RUMBLE_BED_ENABLED = undefined;
  }

  function pickHardtechnoVariant(genre, history, state, songRecipe) {
    // Ahora cubre toda la familia DURA (hardtechno + industrial/gabber/hardcore): cada uno
    // tiene su tabla de variantes por canción. Los flags de rumble/textura solo surten
    // efecto donde el género está cableado (p.ej. gabber no recibe rumble → inocuos).
    const variants = HARD_FAMILY_VARIANTS[genre];
    if (!variants) {
      // Solo limpiar si veníamos de una variante (evita pisar flags que el usuario
      // pudiera haber puesto a mano para otro género).
      if (state.hardtechnoVariant) clearHardtechnoVariantFlags();
      state.hardtechnoVariant = null;
      return null;
    }
    history.hardtechnoVariant = Array.isArray(history.hardtechnoVariant) ? history.hardtechnoVariant : [];
    // Una variante que declara `caras` solo sale sobre ellas (hardcore: la nave industrial no va con el happy).
    const propias = variants.filter((v) => !v.caras || (songRecipe && v.caras.includes(songRecipe.name)));
    const names = (propias.length ? propias : variants).map((v) => v.name);
    const currentName = state.hardtechnoVariant || null;
    const nextName = pickAvoiding(names, history.hardtechnoVariant, currentName);
    const variant = variants.find((v) => v.name === nextName) || null;
    if (!variant) return null;
    pushHistory(history.hardtechnoVariant, variant.name);
    state.hardtechnoVariant = variant.name;

    // 1) Fusionar BPM/energía/densidad en la receta activa → BPM (run-bar),
    //    energía (get-macro-phase-profile) y densidad (apply-melody-enhancement)
    //    la honran sin tocar más sitios. La variante MANDA sobre la receta base.
    //    Lo que la variante no declara se queda con la cara (hardcore: el tempo es de su cara).
    if (songRecipe) {
      if (Array.isArray(variant.bpm)) songRecipe.bpm = variant.bpm.slice();
      if (Number.isFinite(variant.energy)) songRecipe.energy = variant.energy;
      if (Number.isFinite(variant.intensity)) songRecipe.intensity = variant.intensity;
      if (Number.isFinite(variant.melodyDensity)) songRecipe.melodyDensity = variant.melodyDensity;
      songRecipe.hardtechnoVariant = variant.name;
    }

    // 2) Rumble en caliente.
    applyHardtechnoVariantRumble(variant);

    // 3) Kick: índice de variante que kick-character.js ya consume por canción.
    if (Number.isFinite(variant.kickVariant)) state.autoComposerSongVariant = variant.kickVariant;

    // 4) Texturas industriales (flags de activación de las capas).
    window.INDUSTRIAL_TEXTURE_ENABLED = variant.texture !== false;
    window.INDUSTRIAL_METAL_ENABLED = variant.metal !== false;
    window.INDUSTRIAL_RUMBLE_BED_ENABLED = variant.bed !== false;

    return variant;
  }


  // AZAR CON SEMILLA POR CANCIÓN (2026-09-08, frente 3 "compartir y volver"): el sorteo de la
  // receta usaba Math.random, así que un enlace con (género, nº de canción) devolvía otra cara.
  // Ahora el azar de la receta —y el de pickAvoiding, que usa— sale de hash(género, nº, 'receta'):
  // misma variedad de siempre (el contador cambia en cada canción) y reproducible. Knob:
  // RECETA_CON_SEMILLA (inlineado el 2026-10-16: siempre activo) = false devuelve Math.random.
  let azarDeReceta = Math.random;
  function sembrarAzarDeReceta(genre, state) {
    if (!window.StrudelPatterns
        || typeof window.StrudelPatterns.mulberry32 !== 'function' || typeof window.StrudelPatterns.hashSeed !== 'function') {
      azarDeReceta = Math.random; return;
    }
    const contador = Number((state || {}).autoComposerSongCounter) || 0;
    azarDeReceta = window.StrudelPatterns.mulberry32(window.StrudelPatterns.hashSeed(String(genre || ''), contador, 'receta'));
  }
  // EN CLUB, EL TEMPO SE LLEVA, NO SE SALTA (2026-11-03, «que no haya brusquedades ni saltos»). Entre
  // dos canciones de club no hay silencio que lo tape y la franja de una cara abarca hasta ~20 BPM
  // (trance 128-148): escribir el tempo en seco era un tropezón del bombo en el compás 0. Con la
  // música sonando se lleva en una rampa de dos compases, como haría un DJ. Además la rampa que
  // apply-genre-immediate pudiera tener en curso (hacia el centro del rango) se sustituye por esta,
  // en vez de pisar este tempo un tick después. En los géneros de forma la canción nueva entra
  // tras su cierre y su aire: ahí el salto es un cambio de canción, se queda como estaba.
  function llevarAlTempoDeLaCara(genre, tempoDeLaCara, tempoVigente, state) {
    const enClub = typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(genre);
    const llevarConRampa = state.playing && enClub && window.__RADIO_RENDER_OFFLINE !== true
      && Math.abs(tempoDeLaCara - tempoVigente) > 2 && typeof window.beginAutoComposerTempoRamp === 'function';
    if (llevarConRampa) {
      window.beginAutoComposerTempoRamp(tempoDeLaCara, (60 / tempoVigente) * 4 * 2);
    } else {
      // …y la rampa que hubiera en marcha se corta (2026-11-10): si el destino nuevo coincide con el tempo de ahora no
      // hace falta rampa, pero la anterior seguía viva y se llevaba el tempo a SU destino un instante después.
      state.autoComposerTempoRampActive = false;
      state.bpm = tempoDeLaCara;
    }
  }

  // TEMPO DE LA CARA (extraído 2026-09-11 de pickSongRecipe para que lo usen los DOS caminos: el sorteo y la cara
  // elegida a mano). Lleva el BPM al centro de la franja `bpm` de la receta dentro del rango del género, con el techo
  // BPM_CAP. Umbral 6 → 2 BPM: con 6, las caras cerca del centro del rango (reggae dub 80, one-drop 81) no llegaban a
  // su tempo y se quedaban en el punto medio del género — el "todos los subgéneros al mismo BPM" colado por el umbral.
  // Knobs de siempre: RECIPE_BPM_SNAP=false, MOBILE_TEMPO_SNAP=false, y el Tempo Lock del usuario manda.
  function aplicarTempoDeLaReceta(genre, recipe, state) {
    // EL SWING DE LA CARA entra con la canción (2026-10-11), antes de las salidas tempranas: el
    // Tempo Lock bloquea el BPM, no el vaivén. El paseo de variation-system lo orbita después
    // (swingIdiomaticoDelGenero). Knob: window.SWING_DE_CARA = false.
    if (window.SWING_DE_CARA !== false && recipe && Number.isFinite(Number(recipe.swing))) {
      state.swing = Number(recipe.swing);
    }
    // EL TRESILLO DE LA CARA (2026-11-16, juez de caras: deep-soul y blues-shuffle piden pulso ternario y no llegaban). El
    // swing de la mezcla está acotado (0,45 en apply-mix-enhancements, 0,75 por tempo) y el soul ni siquiera swinguea en
    // corcheas, sino en semicorcheas: ninguna cara podía tocar en tresillo. La cara que lo declara (`tresillo: 0..1`, 1 =
    // tresillo exacto 67:33) retrasa la segunda corchea de cada pulso como el western swing (get-step-timing.js), sea cual
    // sea su género. Se borra con cada canción para que no se herede.
    state.tresilloDeLaCara = (recipe && Number.isFinite(Number(recipe.tresillo)))
      ? Math.max(0, Math.min(1, Number(recipe.tresillo))) : null;
    // EL TEMPO CON EL QUE EMPIEZA LA CANCIÓN (2026-10-06), aparte del objetivo: el objetivo respira por
    // sección (medido en un thrash: 195 → 182 → 193 → 160 dentro de la misma canción) y el largo de la
    // canción, que va en minutos (apply-macro-structure, sueloDeCancionLarga), bailaba con él entre 128 y
    // 156 compases: la cadencia final se escribía para un final que no llegaba. Este no se mueve hasta la
    // canción siguiente. Se apunta antes de las salidas tempranas: con el tempo bloqueado, es ese.
    state.autoComposerBpmDeLaCancion = Number(state.bpm) || 120;
    if ((window.MOBILE_TEMPO_SNAP === false) || state.autoComposerTempoLockEnabled) return;
    if (!recipe || !Array.isArray(recipe.bpm) || typeof AUTO_COMPOSER_GENRE_TEMPOS === 'undefined') return;
    const tempos = (typeof window.rangoTempoDelGenero?.deLaReceta === 'function')
      ? window.rangoTempoDelGenero.deLaReceta(genre, recipe)
      : AUTO_COMPOSER_GENRE_TEMPOS[String(genre || '').toLowerCase()];
    if (!tempos || !Number.isFinite(tempos.min) || !Number.isFinite(tempos.max)) return;
    // DENTRO DE LA FRANJA, NO EN SU CENTRO (2026-10-04, `npm run variedad`: dub-techno a 123 BPM en sus tres
    // vueltas, cada cara siempre a su mismo BPM). La franja es la identidad de la cara (lo duro arriba, lo
    // suave abajo); dentro de ella, cada canción cae en su sitio por (género, nº), reproducible por enlace.
    const desdeFranja = Number(recipe.bpm[0]);
    const hastaFranja = Number(recipe.bpm[1]);
    let puntoDeLaFranja = 0.5;
    if (window.StrudelPatterns && typeof window.StrudelPatterns.hashSeed === 'function') {
      const contadorDeCancion = Math.abs(Number(state.autoComposerSongCounter) || 0);
      puntoDeLaFranja = window.StrudelPatterns.mulberry32(window.StrudelPatterns.hashSeed(String(genre || ''), contadorDeCancion, 'tempo'))();
    }
    const posicionEnElRango = desdeFranja + (hastaFranja - desdeFranja) * puntoDeLaFranja;
    const objetivo = Math.round(tempos.min + (tempos.max - tempos.min) * Math.min(1, Math.max(0, posicionEnElRango)));
    // Techo global BPM_CAP (ver apply-genre-immediate): el mismo mando en el otro escritor de tempo.
    const techoBpmSnap = Number(window.BPM_CAP);
    const objetivoConTecho = (Number.isFinite(techoBpmSnap) && techoBpmSnap >= 60) ? Math.min(objetivo, techoBpmSnap) : objetivo;
    // Umbral «más de 2 BPM» → «cualquier diferencia» (2026-10-03): en un rango estrecho (deep house) todas las caras quedaban a 2 BPM o menos del
    // tempo vigente y ninguna se movía — `npm run variedad` las daba TODAS a 120. Es un cambio de canción: saltar
    // 1-2 BPM no se oye como tropiezo. Knob: window.TEMPO_RECETA_UMBRAL_BPM (número; 2 = el de antes).
    const umbralBpm = Number.isFinite(Number(window.TEMPO_RECETA_UMBRAL_BPM)) ? Number(window.TEMPO_RECETA_UMBRAL_BPM) : 0;
    const tempoVigente = Number(state.bpm) || 120;
    // Con una rampa en marcha, lo vigente es su DESTINO (2026-11-10): comparando con state.bpm, que aún es el de
    // partida, la segunda llamada —la de la variante dura, con otra franja— veía «ya estoy ahí» y dejaba correr la
    // rampa hacia el tempo de la cara.
    const destinoVigente = state.autoComposerTempoRampActive === true && Number.isFinite(Number(state.autoComposerTempoRampToBpm))
      ? Number(state.autoComposerTempoRampToBpm) : tempoVigente;
    if (Math.abs(objetivoConTecho - destinoVigente) > umbralBpm) {
      const tempoDeLaCara = Math.max((window.rangoTempoDelGenero?.suelo?.() || 60), Math.min((window.rangoTempoDelGenero?.techo?.() || 200), objetivoConTecho));
      llevarAlTempoDeLaCara(genre, tempoDeLaCara, tempoVigente, state);
      state.autoComposerTempoTargetBpm = tempoDeLaCara;
      // El ancla y el tempo de la canción son el DESTINO (con rampa, state.bpm aún es el de partida).
      state.autoComposerTempoAnchorBpm = tempoDeLaCara;
      state.autoComposerBpmDeLaCancion = tempoDeLaCara;
      return;
    }
    // EL ANCLA DEL CICLO DE TEMPO SE REPLANTA EN LA CARA (2026-10-27, espía de rampas): el ciclo de run-bar
    // mezcla su objetivo con `autoComposerTempoAnchorBpm`, una memoria que solo se movía un 60 % al cambiar
    // de género y nunca al cambiar de canción. Flamenco «tientos» (franja 74-80) arrancaba a 75 con el ancla
    // en 98 y subía 1,3 BPM por ciclo hasta 88 al final de la canción: "acelerado" sin que nadie lo pidiera.
    // La cara ES el tempo de la canción; el ancla parte de él y el ciclo solo respira alrededor.
    state.autoComposerTempoAnchorBpm = Number(state.bpm) || 120;
    state.autoComposerBpmDeLaCancion = Number(state.bpm) || 120;
  }

  // IDENTIDAD DE FUSIÓN — el cruce mestizo, la voz invitada, el lead cruzado y la pluma.
  // Vive en su propia función (2026-09-15) porque hay DOS caminos hasta una receta de
  // fusión: el sorteo normal y la CARA FORZADA del selector del AutoDJ. El segundo hacía
  // `return` 250 líneas antes de llegar aquí, así que elegir una cara a mano dejaba a
  // fusión sin alma, sin invitado y sin colores: breakbeat con lead distorted. Es la
  // tercera vez que un `return` temprano se come una etapa de esta misma función (el tempo
  // el 09-11, el solo de piano de jazz el 09-13): si nace un tercer camino, que llame aquí.
  // LA IDENTIDAD DE LA CANCIÓN, SEMBRADA (2026-11-03, PLAN-DIEZ F5.2): voz invitada, lead cruzado, arquetipo de fusión y
  // capa que descansa salen de (género, nº), sin sal de la sesión, como receta, forma, tono y variante: el enlace ?n= los
  // trae. Antes eran Math.random tras la siembra por canción de SemillaDeSesion (que en el arnés no corre).
  function dadoDeIdentidad(genero, cancion, sal) {
    return window.Semillas ? window.Semillas.azar(String(genero || ''), Number(cancion) || 0, sal) : Math.random;
  }

  function aplicarIdentidadDeFusion(genre, recipe, state) {
    if (String(genre).toLowerCase() !== 'fusion') return;
    // El bajo con firma de la base de la cara (fusion-material-de-la-base.js). Antes del `sinCruce`:
    // las caras de art-pop también tienen base.
    window.MaterialDeLaBase?.aplicarALaReceta(state.autoComposerSongRecipe);
    // INDUS-JUNGLE, MÁS INDUS QUE JUNGLE (2026-11-01, el usuario: «me gustaba cuando era más industrial que jungle»). El
    // groove es siempre la máquina (`pisadaIndustrial` y hermanas); el jungle queda como arrebato: en lo alto (build, drop,
    // final), una de cada dos canciones suelta el break roto y la otra sube a la marcha 4×4 de chapa. Sembrado por canción.
    const recetaDeCancion = state.autoComposerSongRecipe;
    if (recetaDeCancion && recetaDeCancion.name === 'indus-jungle' && window.Semillas && typeof window.Semillas.azar === 'function') {
      const tirada = window.Semillas.azar('fusion', 'indus-en-lo-alto', Number(state.autoComposerSongCounter) || 0)();
      recetaDeCancion.drumVariantAlta = tirada < 1 / 2 ? 'rotoDoble' : 'marchaIndustrial';
    }
    // LA CARA QUE YA ES UNA CANCIÓN (2026-09-25, las caras de art-pop): `sinCruce` = su escala, su progresión y
    // su voz SON el referente. Un alma encima (el oud, el acordeón de cumbia) le cambiaría la
    // armonía y el invitado — dejaría de ser esa canción para ser otra fusión más.
    if ((recipe && recipe.sinCruce) || (state.autoComposerSongRecipe && state.autoComposerSongRecipe.sinCruce)) return;
      const probInvitada = window.FUSION_VOZ_INVITADA === false ? 0
        : (Number.isFinite(Number(window.FUSION_VOZ_INVITADA))
          ? Math.max(0, Math.min(1, Number(window.FUSION_VOZ_INVITADA))) : 0.45);
      // CRUCE MESTIZO (2026-09-10): base + alma + colores de géneros distintos. Si cruza,
      // la voz invitada y el lead cruzado de abajo (caras sueltas, varias ya borradas) no
      // se aplican encima. Ver src/autocomposer/cruce-de-fusion.js.
      const cruceAplicado = !!(window.CruceDeFusion && window.CruceDeFusion.aplicar(state.autoComposerSongRecipe, state));
      const parejas = PAREJAS_INVITADAS[String(recipe.subgenre || '').toLowerCase()];
      const dadoDeLaInvitada = dadoDeIdentidad(genre, state.autoComposerSongCounter, 'voz-invitada');
      if (!cruceAplicado && Array.isArray(parejas) && parejas.length && dadoDeLaInvitada() < probInvitada) {
        const pareja = parejas[Math.floor(dadoDeLaInvitada() * parejas.length)];
        state.autoComposerSongRecipe.vozInvitada = pareja[0];
        state.autoComposerSongRecipe.caraInvitada = pareja[1];
        // El subgénero de la invitada viaja EN la receta: el sembrador de batería lo
        // necesita para el patrón híbrido y RECIPE_FAMILIES es privado de este archivo.
        state.autoComposerSongRecipe.caraInvitadaSub = String(
          (RECIPE_FAMILIES.fusionFamily || []).find((r) => r.name === pareja[1])?.subgenre || '');
      }
      const probCruce = window.FUSION_LEAD_CRUZADO === false ? 0
        : (Number.isFinite(Number(window.FUSION_LEAD_CRUZADO))
          ? Math.max(0, Math.min(1, Number(window.FUSION_LEAD_CRUZADO))) : 0.5);
      const vocesDeBase = VOCES_CRUZADAS[String(recipe.subgenre || '').toLowerCase()];
      if (!cruceAplicado && Array.isArray(vocesDeBase) && dadoDeLaInvitada() < probCruce) {
        // Ni repetir el lead propio de la cara ni doblar la voz invitada de brass.
        const vocesNuevas = vocesDeBase.filter((v) => v !== recipe.lead
          && v !== state.autoComposerSongRecipe.vozInvitada);
        if (vocesNuevas.length) {
          const vozCruzada = vocesNuevas[Math.floor(dadoDeLaInvitada() * vocesNuevas.length)];
          state.autoComposerSongRecipe.leadDeLaCara = state.autoComposerSongRecipe.lead;
          state.autoComposerSongRecipe.lead = vozCruzada;      // el gate de recipe.lead ya manda
          state.autoComposerSongRecipe.vozCruzada = vozCruzada; // traza para quienSono/evals
          // PRECALENTAR LA VOZ CRUZADA (2026-08-28, cazado en vivo: cara dark-synthpop
          // con vozCruzada clarinet y el clarinete NO sonó — banco frío → el trigger
          // cayó a un preset synth (acid) en registro 82-91, el "fiufiu"). Es el
          // patrón [precalentar-paleta-de-lead]: banco no cacheado = timbre
          // descartado. Fire-and-forget: si no llega a tiempo, los primeros compases
          // caen al fallback y el resto de la canción ya suena la voz elegida.
          if (typeof window.preloadInstrumentBanks === 'function'
              && !/^(distorted|supersaw|pluck|acid|industrial-stab|organ)$/.test(vozCruzada)) {
            try { window.preloadInstrumentBanks([vozCruzada]).catch(() => {}); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          }
        }
      }
      // fraseoDe (cruce mestizo): la pluma es la del invitado del alma, no la del timbre de
      // la casa — la banda toca el material de otro mundo con sus instrumentos.
      const plumaDeVoz = CARACTER_POR_VOZ[String(state.autoComposerSongRecipe.fraseoDe || state.autoComposerSongRecipe.lead || '')];
      if (plumaDeVoz && !state.autoComposerSongRecipe.melody) {
        state.autoComposerSongRecipe.melody = plumaDeVoz;
      }
  }

  // CARAS DE UN GÉNERO VIRTUAL (2026-09-18, revisando el colchón de sueño). Sueño, órbita y
  // palimpsesto-hard tienen POOL PROPIO (SUENO_RECIPES / ORBITA_RECIPES / las viscerales de
  // palimpsesto) que pisa la rotación del género padre más abajo — pero ni el selector de cara
  // ni el forzado los conocían: ambos miraban RECIPE_FAMILIES por la clave YA reescrita
  // ('ingravidez'). Consecuencia medida: el selector de sueño ofrecía las caras de ingravidez
  // (nocturno/amanecer/abismo…) y elegir una devolvía a sueño las oleadas épicas y la disonancia
  // que el modo existe para quitar — un colchón para dormir con el viaje de ingravidez dentro.
  // Un solo sitio decide el pool, y lo comparten el forzado y recetasDelGenero.
  function poolDeCarasDelGeneroVivo(genre, state) {
    const clave = String(genre || '').toLowerCase();
    const st = state || window.state || {};
    const esIngravidez = clave === 'ingravidez' || clave === 'sueno' || clave === 'orbita';
    if (esIngravidez && (clave === 'sueno' || st.autoComposerSuenoMode === true)
        && Array.isArray(window.SUENO_RECIPES) && window.SUENO_RECIPES.length) return window.SUENO_RECIPES;
    if (esIngravidez && (clave === 'orbita' || st.autoComposerOrbitaMode === true)
        && Array.isArray(window.ORBITA_RECIPES) && window.ORBITA_RECIPES.length) return window.ORBITA_RECIPES;
    if ((clave === 'palimpsesto-hard' || (clave === 'palimpsesto' && st.autoComposerPalimpsestoDuro === true))) {
      // Solo las marcadas `duro` (11-19): por intención se colaba «enmienda», visceral pero de las contemplativas (0,88).
      const familia = RECIPE_FAMILIES.palimpsestoFamily || [];
      const marcadas = familia.filter((r) => r.duro === true);
      const duras = marcadas.length ? marcadas : familia.filter((r) => r.intencion === 'visceral');
      // Sus timbres de nave (lead y grave) solo en modo duro: el contemplativo sortea las mismas caras con su paleta.
      if (duras.length) return duras.map((receta) => (receta.enModoDuro ? { ...receta, ...receta.enModoDuro } : receta));
    }
    // TALLER 🏭 (11-05): el virtual tiene SU cara (la nave); industrial ya no la sortea — la cara es del taller.
    if (clave === 'taller' || clave === 'industrial') {
      const deIndustrial = RECIPE_FAMILIES.industrialFamily || [];
      const enModoTaller = clave === 'taller' || st.autoComposerTallerMode === true;
      const pool = deIndustrial.filter((receta) => (receta.delTaller === true) === enModoTaller);
      if (pool.length) return pool;
    }
    // ASIA 🏯 (11-09): el virtual sobre world sortea SUS caras (asiaFamily); world sigue con las suyas.
    if ((clave === 'asia' || (clave === 'world' && st.autoComposerAsiaMode === true))
        && Array.isArray(RECIPE_FAMILIES.asiaFamily) && RECIPE_FAMILIES.asiaFamily.length) return RECIPE_FAMILIES.asiaFamily;
    // DUB 🎚 (12-14): el virtual sobre reggae sortea SUS caras (dubFamily); reggae sigue con las suyas (y su cara dub).
    if ((clave === 'dub' || (clave === 'reggae' && st.autoComposerDubMode === true))
        && Array.isArray(RECIPE_FAMILIES.dubFamily) && RECIPE_FAMILIES.dubFamily.length) return RECIPE_FAMILIES.dubFamily;
    const familia = GENRE_RECIPE_FAMILY[clave];
    return familia ? RECIPE_FAMILIES[familia] : null;
  }

  function pickSongRecipe(genre, history, state) {
    sembrarAzarDeReceta(genre, state);
    // FORZAR UNA RECETA (2026-08-05) — instrumentación, no comportamiento. Verificar un
    // cambio que solo actúa en ciertas recetas era imposible: el palo/subestilo lo sortea
    // el contador de canción, y midiendo el picado del flamenco cayeron CUATRO snapshots
    // seguidos en palos hondos (caña, siguiriya) — justo donde el cambio no debe notarse.
    // Sin poder fijar la receta, la única alternativa era repetir sondas hasta tener
    // suerte, o afirmar sin medir. Con esto se pide el caso concreto:
    //   window.forceSongRecipe('buleria')  → esa receta en cada canción
    //   window.forceSongRecipe(null)       → vuelve al sorteo
    // Busca por `name` y por `subgenre`, en la familia del género activo.
    const recetaForzada = String(window.__forceSongRecipe || '').toLowerCase();
    if (recetaForzada) {
      const pool = poolDeCarasDelGeneroVivo(genre, state);
      const buscarEnLaFamilia = (pedida) => (Array.isArray(pool)
        ? pool.find((r) => String(r.name || '').toLowerCase() === pedida
            || String(r.subgenre || '').toLowerCase() === pedida) || null
        : null);
      let elegida = buscarEnLaFamilia(recetaForzada);
      // NOMBRE DE ANTES (2026-11-10): un enlace o una lista guardada pueden pedir la cara por el nombre que tenía.
      // Solo se traduce si con el nombre pedido no hay cara en ESTA familia (en reggae `roots` sigue existiendo),
      // y lo fijado pasa a ser el nombre de ahora para que el selector lo reconozca.
      if (!elegida && window.NombresDeAntes) {
        elegida = buscarEnLaFamilia(String(window.NombresDeAntes.deCara(recetaForzada)).toLowerCase());
        if (elegida) window.__forceSongRecipe = String(elegida.name || elegida.subgenre || '');
      }
      if (elegida) {
        state.autoComposerSongRecipe = { ...elegida, genre };
        if (window.VidaDePalimpsesto) {
          try { window.VidaDePalimpsesto.aplicar(state.autoComposerSongRecipe, state); } catch (e) { window.RedDeFallos?.avisar(e, 'VidaDePalimpsesto.aplicar'); }
        }
        // La cara ELEGIDA también lleva su tempo (2026-09-11): este camino devolvía la receta antes del snap de BPM,
        // así que al escoger cara en el selector el tempo se quedaba en el centro del rango del género.
        aplicarTempoDeLaReceta(genre, state.autoComposerSongRecipe, state);
        // ...y su IDENTIDAD DE FUSIÓN (2026-09-15): medido con las 15 caras forzadas una a
        // una, `cruce` y `vozInvitada` salían null en TODAS — elegir cara en el selector
        // dejaba a fusión sin el cruce mestizo que es su razón de ser. Con el sorteo normal
        // sí cruzaba, así que el fallo era exclusivo de este camino.
        aplicarIdentidadDeFusion(genre, elegida, state);
        return state.autoComposerSongRecipe;
      }
    }
    // PALIMPSESTO HARD 🪓: con el flag, el sorteo rota SOLO las dos recetas viscerales
    // (raspado/sobrescritura) — mismo patrón que los ciclos de sueño.
    // (11-19) El pool es el de poolDeCarasDelGeneroVivo —antes había aquí una copia que filtraba por intención y dejaba
    // pasar «enmienda»— y la cara lleva su tempo, como la elegida en el selector: este camino devolvía la receta antes del
    // snap de BPM y el modo duro sonaba a 126-128 aunque sus caras piden la parte alta del rango.
    if (genre === 'palimpsesto' && state.autoComposerPalimpsestoDuro === true) {
      const duras = poolDeCarasDelGeneroVivo('palimpsesto-hard', state) || [];
      if (duras.length) {
        const nDuro = Math.abs(Number(state.autoComposerSongCounter) || 0);
        state.autoComposerSongRecipe = { ...duras[nDuro % duras.length], genre };
        aplicarTempoDeLaReceta('palimpsesto-hard', state.autoComposerSongRecipe, state);   // su rango, no el del tronco (70-92)
        return state.autoComposerSongRecipe;
      }
    }
    // MODO SUEÑO: pisa la rotación de recetas de ingravidez (nocturno/amanecer/
    // abismo/dub/psiconauta) — que metían swells, disonancia y ecos a tritono — con
    // una receta ÚNICA plana y consonante. Ver ingravidez-sleep-mode.js.
    if (genre === 'ingravidez' && typeof window.isIngravidezSleepMode === 'function'
        && window.isIngravidezSleepMode() && window.INGRAVIDEZ_SLEEP_RECIPE) {
      // CICLOS DE SUEÑO: la noche rota por sus fases (ligero→profundo→REM),
      // cada una con su carácter onírico. SUENO_CYCLES=false → receta única.
      if (Array.isArray(window.SUENO_RECIPES) && window.SUENO_RECIPES.length) {
        // La noche en orden desde que se entró en sueño (RelojDeSueno.recetaDeLaNoche): la ligera abre.
        const nSueno = Math.abs(Number(state.autoComposerSongCounter) || 0);
        const recetaDeLaNoche = window.RelojDeSueno ? window.RelojDeSueno.recetaDeLaNoche() : null;
        state.autoComposerSongRecipe = { ...(recetaDeLaNoche || window.SUENO_RECIPES[nSueno % window.SUENO_RECIPES.length]), genre };
      } else {
        state.autoComposerSongRecipe = { ...window.INGRAVIDEZ_SLEEP_RECIPE, genre };
      }
      // CADA FASE DE LA NOCHE A SU TEMPO (2026-11-07, censo con las cartas: sueño a 56-73 BPM con la carta
      // pidiendo 48-52). Como órbita antes del 09-29, esta rama salía antes del salto de tempo de la cara:
      // el sueño se quedaba en el centro de ingravidez (56) y el ciclo lo subía desde ahí.
      aplicarTempoDeLaReceta(genre, state.autoComposerSongRecipe, state);
      return state.autoComposerSongRecipe;
    }
    // MODO ÓRBITA 🛰 (orbita-mode.js): recetas propias con pulso — pisan la
    // rotación de ingravidez igual que hace sueño, rotando entre las 3.
    if (genre === 'ingravidez' && typeof window.isIngravidezOrbitaMode === 'function'
        && window.isIngravidezOrbitaMode() && Array.isArray(window.ORBITA_RECIPES) && window.ORBITA_RECIPES.length) {
      const nOrb = Math.abs(Number(state.autoComposerSongCounter) || 0);
      // ARCO DE MISIÓN (08-24): despegue→crucero→anomalía→reentrada, ver orbita-mode.js.
      const recetaMision = (typeof window.orbitaRecetaParaCancion === 'function')
        ? window.orbitaRecetaParaCancion(nOrb) : null;
      state.autoComposerSongRecipe = { ...(recetaMision || window.ORBITA_RECIPES[nOrb % window.ORBITA_RECIPES.length]), genre };
      state.autoComposerTempoFastCycles = 4;
      state.autoComposerSongDrumVariant = 'orbita-' + ['offbeat', 'ralo', 'corrido'][nOrb % 3];
      state.autoComposerSongDrumVariantGenre = 'ingravidez';   // sin la firma, el lector descarta la variante
      // CADA CANCIÓN A SU TEMPO, TAMBIÉN EN ESCRITORIO (2026-09-29, oído: "orbital se ralentiza").
      // Esta rama sale antes del salto de tempo que hacen TODOS los géneros al cambiar de canción
      // (aplicarTempoDeLaReceta), y solo saltaba en móvil. En escritorio el tempo iba reptando desde
      // el de la canción anterior: medido en vivo, orbita-oscura pide 140-144, arrancó a 135 y acabó
      // la canción entera (2,5 min) en 139,4 sin llegar; la siguiente, desde ahí, en 140,5. El salto
      // es el mismo de los demás géneros, y con el modo activo su rango ya es el de órbita (128-144).
      aplicarTempoDeLaReceta(genre, state.autoComposerSongRecipe, state);
      return state.autoComposerSongRecipe;
    }
    // El pool sale del mismo sitio que el forzado y el selector (poolDeCarasDelGeneroVivo): sin eso, industrial
    // sorteaba también la cara del taller, que desde el 11-05 es solo del género virtual taller 🏭.
    const pool = poolDeCarasDelGeneroVivo(genre, state) || RECIPE_FAMILIES[GENRE_RECIPE_FAMILY[genre]] || null;
    if (!pool || !pool.length) return null;
    history.recipe = Array.isArray(history.recipe) ? history.recipe : [];
    const currentName = state.autoComposerSongRecipe ? state.autoComposerSongRecipe.name : null;
    // VIDILLA en rotación general ("le falta vidilla al celta" + varios aires/eresias
    // seguidos suenan a apagado aunque nada esté roto): las recetas marcadas
    // `calma: true` (aires/lamentos: eresia, caoineadh, alala, sean-nós, harp-air)
    // entran como CONTRASTE ~1 de cada 5 canciones y nunca dos seguidas; el resto
    // del tiempo rotan las danzas (reel/jig/muiñeira/an-dro…). Aplica a cualquier
    // familia que marque recetas de calma. Knob: window.CALM_RECIPE_CHANCE (def 0.2).
    let candidatas = pool;
    const recetasCalma = pool.filter((r) => r.calma === true);
    // MOOD DE SESIÓN (selector de la topbar, window.SESSION_MOOD): sesga la
    // rotación sin quitarle variedad — 'general' es el equilibrio de siempre,
    // 'emocional' invita a aires/lamentos y danzas suaves, 'festival' llena la
    // pista (calma casi nunca, danzas de energía alta primero). El knob fino
    // CALM_RECIPE_CHANCE sigue mandando si está definido.
    const moodSesion = String(window.SESSION_MOOD || 'general');
    if (recetasCalma.length && recetasCalma.length < pool.length) {
      // FUSIÓN 'más caña y más electro' (2026-08-27): la calma entra la mitad de veces.
      const calmPorMood = genre === 'fusion'
        ? { general: 0.1, emocional: 0.3, festival: 0.02 }
        : { general: 0.2, emocional: 0.55, festival: 0.04 };
      const calmChance = Number.isFinite(Number(window.CALM_RECIPE_CHANCE))
        ? Math.max(0, Math.min(1, Number(window.CALM_RECIPE_CHANCE)))
        : (calmPorMood[moodSesion] ?? 0.2);
      const actualEsCalma = pool.some((r) => r.name === currentName && r.calma === true);
      const tocaCalma = !actualEsCalma && azarDeReceta() < calmChance;
      candidatas = tocaCalma ? recetasCalma : pool.filter((r) => r.calma !== true);
    }
    // Dentro de las danzas, el mood inclina por ENERGÍA (con red: si el filtro
    // deja menos de 3 recetas, se queda el grupo entero — nunca empobrecer).
    if (moodSesion !== 'general' && candidatas.length > 3 && !candidatas.every((r) => r.calma === true)) {
      const filtro = moodSesion === 'festival'
        ? candidatas.filter((r) => (Number(r.energy) || 1) >= 1.06)
        : candidatas.filter((r) => (Number(r.energy) || 1) <= 1.1);
      if (filtro.length >= 3) candidatas = filtro;
    }
    // FUSIÓN: SESGO DE CAÑA (2026-08-26, "un poco más de hard e industrial"): con 19
    // caras el sorteo uniforme deja las duras en ~26%; el sesgo saca canciones del
    // subconjunto duro sin quitar variedad al resto. Knob: window.FUSION_HARD_CHANCE
    // (0..1). Def 0.34→0.50 y psicobeat/ragga al subconjunto (2026-08-26, "falta más
    // electrónica y más caña"): la mitad de las canciones salen del bando duro.
    // FUSIÓN: SORTEO PONDERADO POR ENERGÍA (2026-08-28, el usuario: "le falta agresividad
    // e intención… tiene muchas caras y se difumina demasiado").
    //
    // El sesgo anterior (FUSION_HARD_CHANCE: "el 65 % de las veces, elige del subconjunto
    // duro") no bastaba, y la razón no era el porcentaje: es que JUSTO DESPUÉS corre
    // SUBGENRE_BALANCE, que reparte las canciones equitativamente entre subgéneros para
    // que ninguno se quede sin salir. En fusión CADA CARA TIENE SU PROPIO SUBGÉNERO, así
    // que ese balance es un sorteo uniforme entre las 20+ caras; con `pickAvoiding`
    // evitando repetir, el sistema garantizaba pasar por todas antes de volver a
    // ninguna. Un género que recorre 26 identidades por turnos no tiene identidad: eso
    // es "se difumina", y estaba escrito en el código, no en el azar.
    //
    // Ahora la energía declarada de cada cara DECIDE cuántas papeletas tiene. Las duras
    // salen del orden de tres veces más que las medias, y las calmas quedan como rareza
    // —siguen existiendo, que era la condición: no se borra ninguna cara—. Y en fusión se
    // salta el balance por subgénero, porque ahí ese reparto ES el problema.
    // Knobs: window.FUSION_PESO_CANA (multiplicador de las duras, def 3),
    //        window.FUSION_PESO_CALMA (el de las suaves, def 0.35),
    //        (knob FUSION_SORTEO_PONDERADO inlineado el 2026-10-24).
    //
    // EL MISMO SESGO, EN TECHNO Y HOUSE (2026-09-21). El usuario, sobre techno (parafraseado): "el de
    // Birmingham, percusivo y sin nota, con distorsión; que sea lo que abunde, pero sin
    // desperdiciar lo que tenemos, para eso están las caras" — y "con el house me pasa
    // parecido". Eso es literalmente lo que hace este sorteo: NO borra ninguna cara, solo
    // reparte las papeletas. Por eso se generaliza en vez de escribir otro mecanismo.
    //
    // El umbral NO puede ser el mismo número para los tres: la energía está en la escala de
    // CADA familia. En fusión las duras pasan de 1,14; en techno el bloque duro está en
    // 1,05-1,15 (warehouse fm-metal, industrial-push industrial-stab, bunker wt-growl,
    // peaktime hard-electro-stab) y lo blando en 0,75-0,94 (deep-dub fm-epiano, hipnotico,
    // melodica fm-marimba); en house el filo empieza en 1,02 (tech-oscuro, rodante,
    // acido-con-filo) y micro/click se quedan abajo. Con el corte de fusión aplicado a
    // techno solo peaktime habría contado como dura y el sesgo no habría hecho casi nada:
    // el umbral por familia es lo que hace que esto no sea un no-op.
    //
    // La fila de fusión reproduce EXACTAMENTE sus dos umbrales previos (1.14 / 1.00) y sus
    // dos pesos (3 / 0.35): esto no cambia el sorteo de fusión.
    // Knobs: window.SESGO_DURO = false lo apaga en todos los géneros; los FUSION_* de
    // siempre siguen mandando en fusión.
    // CON LA BOLSA, EL SESGO, EL GUSTO Y EL BALANCE POR SUBGÉNERO SON PAPELETAS DE LA BOLSA (copiasDeLaBolsa),
    // no un sorteo que deja UNA candidata: ver elegirCaraSinRepetir. Sin bolsa, el sorteo de siempre.
    const bolsaReparte = true;
    const papeletasDe = bolsaReparte || !window.BolsaDeCaras ? null : window.BolsaDeCaras.papeletasDelSesgo(genre);
    let sorteoPonderadoDeFusion = false;
    if (papeletasDe && candidatas.length > 3) {
      // La actual queda fuera del bombo: dos canciones seguidas con la misma cara es
      // justo lo contrario de variedad, y con las duras pesando 3 pasaría a menudo.
      const elegibles = candidatas.filter((r) => r.name !== currentName);
      const bombo = elegibles.length ? elegibles : candidatas;
      const total = bombo.reduce((suma, receta) => suma + papeletasDe(receta), 0);
      if (total > 0) {
        let tirada = azarDeReceta() * total;
        for (const receta of bombo) {
          tirada -= papeletasDe(receta);
          if (tirada <= 0) { candidatas = [receta]; sorteoPonderadoDeFusion = true; break; }
        }
      }
    }
    // EL GUSTO APRENDIDO PESA (2026-09-09, horizonte 1 del informe: "el oyente cierra el círculo").
    // Los veredictos 👍😐👎 guardaban género y cara desde el 09-08 y solo servían para el informe:
    // nadie los usaba para DECIDIR. Aquí la rotación los mira — la cara que gustó dos veces o más
    // entra con papeletas dobles y la que no gustó con la mitad. NUNCA se elimina ninguna: un
    // motor que solo repite lo que ya gustó deja de sorprender, y la sorpresa es la mitad del
    // encargo. Hacen falta al menos dos veredictos de una cara para que cuente (con uno hay
    // anécdota, no señal).
    if (!bolsaReparte && candidatas.length > 2 && !sorteoPonderadoDeFusion
        && window.Veredictos && typeof window.Veredictos.gustoPorCara === 'function') {
      try {
        const gusto = window.Veredictos.gustoPorCara(genre);
        if (gusto && Object.keys(gusto).length) {
          const papeletas = (receta) => {
            const nota = gusto[String(receta.name || '')];
            if (!Number.isFinite(nota)) return 1;
            return nota > 0.3 ? 2 : (nota < -0.3 ? 0.5 : 1);
          };
          const elegiblesGusto = candidatas.filter((r) => r.name !== currentName);
          const bomboGusto = elegiblesGusto.length ? elegiblesGusto : candidatas;
          const totalGusto = bomboGusto.reduce((suma, r) => suma + papeletas(r), 0);
          if (totalGusto > 0) {
            let tiradaGusto = azarDeReceta() * totalGusto;
            for (const receta of bomboGusto) {
              tiradaGusto -= papeletas(receta);
              if (tiradaGusto <= 0) { candidatas = [receta]; break; }
            }
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'gusto aprendido'); }
    }
    // CELTA: BALANCE POR SUBGÉNERO (feedback usuario "hay subgéneros que no entran nunca / las
    // melodías se parecen"). irlandés tiene 8 recetas vs 2-4 de bretón/escocés/vasco/gaélico/celta,
    // así que elegir por NOMBRE dentro del pool dejaba a irlandés dominando y a los pequeños casi
    // sin salir. Ahora elegimos primero el SUBGÉNERO (evitando los recientes) y luego una receta
    // dentro → todos los subgéneros entran por igual, cada uno con su metro/lead/carácter.
    // Aplica a cualquier familia con subgéneros y >2 en juego. Knob: SUBGENRE_BALANCE=false.
    if (!bolsaReparte && window.SUBGENRE_BALANCE !== false && candidatas.length > 3 && !sorteoPonderadoDeFusion) {
      history.subgenre = Array.isArray(history.subgenre) ? history.subgenre : [];
      const subgeneros = [...new Set(candidatas.map((r) => String(r.subgenre || '').toLowerCase()).filter(Boolean))];
      if (subgeneros.length > 2) {
        const currentSub = String((state.autoComposerSongRecipe || {}).subgenre || '').toLowerCase();
        const nextSub = pickAvoiding(subgeneros, history.subgenre, currentSub);
        const porSub = candidatas.filter((r) => String(r.subgenre || '').toLowerCase() === nextSub);
        if (porSub.length) {
          candidatas = porSub;
          pushHistory(history.subgenre, nextSub);
        }
      }
    }
    // ── LA CARA DURA UN BLOQUE, NO UNA CANCIÓN (2026-09-01) ────────────────────────────
    // El usuario: "mi fusión no tiene pegada ni memorabilidad ni fluidez como los grupos
    // de referencia… se queda en música experimental más que bailable". La causa estaba
    // escrita en el sorteo, no en la mezcla: 28 caras cambiando CADA canción. Los grupos
    // de referencia (big beat, acid jazz, trip-hop) son UNA identidad con
    // cuatro trucos repetidos hasta que se te graban; un motor que estrena banda cada tres
    // minutos no puede ser memorable, porque la memoria se construye por REPETICIÓN.
    // Ahora la cara sorteada se SOSTIENE varias canciones seguidas: mismo kit, mismo bajo,
    // misma forma, mismo timbre y tempo vecino — el disco de una banda en vez de una
    // gramola de homenajes. Lo que sí sigue cambiando dentro del bloque: progresión, tema,
    // estructura, emoción y la voz invitada/cruzada (los temas de un disco no son clones).
    // Knob: window.FUSION_BLOQUE_CANCIONES (def 3; 1 = una cara por canción, el de antes).
    const esFusion = String(genre || '').toLowerCase() === 'fusion';
    const largoDelBloque = Number.isFinite(Number(window.FUSION_BLOQUE_CANCIONES))
      ? Math.max(1, Math.round(Number(window.FUSION_BLOQUE_CANCIONES))) : 3;
    let caraSostenida = null;
    if (esFusion && largoDelBloque > 1) {
      const bloque = state.__fusionBloqueDeCara;
      // El bloque solo sigue vivo si la cara que sostiene es la que suena AHORA: si algo
      // externo cambió la receta (forzada, otro género de por medio) se rompe solo.
      if (bloque && bloque.cara && bloque.cara === currentName && bloque.restantes > 0
          && pool.some((r) => r.name === bloque.cara)) {
        bloque.restantes -= 1;
        caraSostenida = bloque.cara;
      }
    }
    const nextName = caraSostenida
      || (window.BolsaDeCaras ? window.BolsaDeCaras.elegir(pool, candidatas, genre, state, currentName) : null)
      || pickAvoiding(candidatas.map((r) => r.name), history.recipe, currentName);
    const recipe = pool.find((r) => r.name === nextName) || null;
    if (esFusion && recipe && !caraSostenida) {
      // Cara nueva: abre bloque. Las canciones que restan la mantendrán.
      state.__fusionBloqueDeCara = { cara: recipe.name, restantes: largoDelBloque - 1 };
    }
    if (recipe) {
      // Marcar el género: los consumidores solo honran la receta si coincide con
      // el género actual (auto-corrige al cambiar de género, como sessionLeadGenre).
      state.autoComposerSongRecipe = { ...recipe, genre };
      // PALETA POR CARA (2026-10-21, censo de caras clonadas: en estos 43 géneros todas o casi todas las caras
      // declaraban el mismo timbre). Knob de A/B: CARAS_CON_PALETA = false quita a la copia el lead, el
      // bajo y los bancos que la cara declara, y la canción vuelve al mapa del género.
      if (window.CARAS_CON_PALETA === false
          && /^(dubstep|trap|drill|chillout|newage|orchestral|breakbeat|industrial|grunge|celtic|edm|punk|reggaeton|afrobeats|jazz|techhouse|deephouse|trance|synthwave|reggae|jungle|balkan|soul|acustico|flamenco|medieval|salsa|blues|gypsyswing|funkrock|cinematic|psytrance|gospel|raggamuffin|rock|hardrock|metal|goa|bossanova|latin|asiandub|hardtechno|balkanbeats)$/.test(String(genre))) {
        delete state.autoComposerSongRecipe.lead;
        delete state.autoComposerSongRecipe.bassBank;
        delete state.autoComposerSongRecipe.bancos;
      }
      // CARÁCTER POR CARA (2026-10-22): las caras que recibieron intención/emoción ese día lo marcan en
      // `caracterAnadido`; con el knob apagado se quitan solo esos campos (los declarados antes se quedan).
      // Knob de A/B: CARAS_CON_CARACTER = false.
      if (window.CARAS_CON_CARACTER === false && state.autoComposerSongRecipe.caracterAnadido) {
        for (const campo of String(state.autoComposerSongRecipe.caracterAnadido).split(',')) delete state.autoComposerSongRecipe[campo.trim()];
      }
      // SITAR DE CUERDA FÍSICA (2026-10-21, oído «las cuerdas del asiandub suenan estiradas», y al
      // preguntar: «sitar»). El banco `sitar` son 8 muestras del FluidR3 GM de 0,2-0,7 s horneadas a
      // 2,8 s repitiendo un bucle de UN ciclo, más 9 derivadas por transposición: estirado por
      // construcción. El motor tiene un sitar de cuerda física con jawari (`cuerda-sitar`, el de la
      // cara raga-dub): pasa a ser el solista de todo el asiandub salvo en las caras que declaran
      // otro (bazar = clarinete). Knob de A/B: SITAR_DE_CUERDA = false vuelve al banco horneado.
      if (window.SITAR_DE_CUERDA !== false && String(genre) === 'asiandub'
          && (!state.autoComposerSongRecipe.lead || state.autoComposerSongRecipe.lead === 'sitar')) {
        state.autoComposerSongRecipe.lead = 'cuerda-sitar';
      }
      // LA FLAUTA DE DUB ES LA TRAVESERA REAL (2026-10-22, el usuario sobre steppers: «igual se podía mejorar un
      // poco cómo toca la flauta»). `ney` es la panflauta GM de FluidR3: 15 muestras de 0,4-1,2 s en bucle, una
      // cada 3 st —la misma historia que el sitar horneado—. La travesera VSCO tiene 39 muestras reales de 2 s, una
      // por semitono, de Si3 a Do#7: aliento de verdad en el registro del bansuri. Para flute e instrument, salvo
      // que la cara declare otra cosa. Knob de A/B: ASIANDUB_FLAUTA_REAL = false vuelve a la panflauta.
      if (window.ASIANDUB_FLAUTA_REAL !== false && String(genre) === 'asiandub') {
        const bancosDeLaCara = { ...(state.autoComposerSongRecipe.bancos || {}) };
        for (const pista of ['flute', 'instrument']) {
          if (!bancosDeLaCara[pista] || /^(ney|transverse-flute)$/.test(bancosDeLaCara[pista])) bancosDeLaCara[pista] = 'transverse-flute-recta';   // la recta (sin bucle) desde el 10-22
        }
        state.autoComposerSongRecipe.bancos = bancosDeLaCara;
      }
      // LA VIDA DE PALIMPSESTO (2026-09-17): cada canción es un día de la vida que nació con la reproducción;
      // su suceso escribe emoción, intención, energía y tempo en esta copia. Ver vida-de-palimpsesto.js.
      if (window.VidaDePalimpsesto) {
        try { window.VidaDePalimpsesto.aplicar(state.autoComposerSongRecipe, state); } catch (e) { window.RedDeFallos?.avisar(e, 'VidaDePalimpsesto.aplicar'); }
      }
      // FUSIÓN ENTRE CARAS — LA VOZ INVITADA (2026-08-26, dirección del usuario: "quiero
      // más fusión ENTRE caras, que quede bonito épico"). Las caras no solo se turnan:
      // ~45% de canciones traen la VOZ de otra cara como invitada, montada en el canal
      // `brass` — que ya tiene partitura de director (responde en el cuerpo, MANDA en el
      // clímax): el violín de art-pop sobre el arpegio del rave, la trompeta de cine
      // sobre el big beat. Parejas CURADAS (bonito/épico), no lotería. El punto único
      // (getGenreTrackInstrument) consume receta.vozInvitada — nadie la pisa.
      // Knob: window.FUSION_VOZ_INVITADA (0..1, def 0.45; false = fuera).
      aplicarIdentidadDeFusion(genre, recipe, state);
      pushHistory(history.recipe, recipe.name);
      // CELTA: publicar las VARIANTES de la canción (bodhrán/strum/drone) YA en
      // el reroll — los consumidores (applyCeltaDrums y el backing de
      // refresh-managed-clip-midi) derivan las MISMAS fórmulas de songCounter,
      // pero el eval:variety lee el estado 150ms tras el reroll (sin compases)
      // y sin esto veía drums=1/accomp='fijo' con las variantes ya sonando.
      if (/^(celtic|celta)$/.test(String(genre || '').toLowerCase())) {
        const nCancion = Math.abs(Number(state.autoComposerSongCounter) || 0);
        // La lista y su módulo vienen de celta-idiom (window.CELTA_SABORES_TIPPER): si se
        // repiten aquí, ampliar los sabores allí no tiene efecto y este espejo publica
        // nombres que ya no existen (pasó al pasar de 3 a 6 en 07-27).
        const saboresCelta = Array.isArray(window.CELTA_SABORES_TIPPER) && window.CELTA_SABORES_TIPPER.length
          ? window.CELTA_SABORES_TIPPER
          : ['clasico', 'aireado', 'rodado'];
        state.autoComposerSongDrumVariant = 'celta-' + saboresCelta[nCancion % saboresCelta.length];
        // FUSIONAR, no reemplazar: pickAutoComposerSessionAccomp (llamado antes en este
        // mismo reroll) ya dejó aquí los timbres del colchón {pad, chords} rotados por
        // canción (accordion-real/folk-harp/cello); reemplazar el objeto los BORRABA y
        // genre-track-instrument-map no veía el pick → el colchón celta quedaba clavado
        // en el timbre por defecto toda la sesión (auditoría 07-17).
        state.autoComposerSessionAccomp = {
          ...(state.autoComposerSessionAccomp || {}),
          celtaStrum: 'v' + ((nCancion + 1) % 3),
          celtaDrone: 'v' + ((nCancion + 2) % 3),
        };
      }
      // BALKAN: misma publicación (el tapan varía su "ka" por canción en balkan-idiom).
      // gypsyswing FUERA (auditoría 07-17): ningún consumidor leía su etiqueta 'balkan-*'
      // (esGeneroBalkan lo excluye) y ADEMÁS pisaba la variante real que ahora elige
      // pickAutoComposerSongDrumVariant vía GENRE_PATTERN_VARIATIONS.gypsyswing.
      if (/^(balkan|balkanbeats)$/.test(String(genre || '').toLowerCase())) {
        const nCancionB = Math.abs(Number(state.autoComposerSongCounter) || 0);
        state.autoComposerSongDrumVariant = 'balkan-' + ['corrido', 'aireado', 'rodado'][nCancionB % 3];
      }
      // FLAMENCO: publicar la rueda de palmas de ESTA canción (applyFlamencoDrums usa la
      // misma fórmula songCounter+compás; sin esta etiqueta eval:variety medía drums=1
      // con las palmas variando de verdad — mismo caso que el iqa árabe).
      if (/^flamenco$/.test(String(genre || '').toLowerCase())) {
        const nCancionF = Math.abs(Number(state.autoComposerSongCounter) || 0);
        state.autoComposerSongDrumVariant = 'palmas-' + ['llana', 'desplazada', 'anticipada'][nCancionF % 3];
      }
      // FUSIÓN (oído 08-26 "no es muy bailona"): el patrón de batería se sembraba UNA
      // vez (con el default plano: kick 1 y 9, cero contratiempo) y ninguna canción lo
      // volvía a tocar — la cara nueva heredaba el ritmo de la vieja. En la frontera se
      // vacía y se resiembra con el patrón DE LA CARA (ensure-drum-seed elige por
      // subgenre; híbrido si hay voz invitada).
      if ((String(genre || '').toLowerCase() === 'fusion')
          && typeof window.ensureAutoDjDrumSeedPattern === 'function') {
        ['kick', 'snare', 'hihat', 'clap'].forEach((trackRitmo) => {
          const idPatron = Number(state.selectedPatternIndex?.[trackRitmo]) || 0;
          const patronVivo = state.patternBank?.[trackRitmo]?.[idPatron];
          if (patronVivo && Array.isArray(patronVivo.steps)) patronVivo.steps.fill(0);
          // Lección dos-rejillas: resembrar el patrón SIN tocar las velocities deja
          // golpes nuevos cayendo en ceros del groove viejo = percusión muda.
          const velVivas = state.patternVelocities && state.patternVelocities[trackRitmo];
          if (Array.isArray(velVivas)) velVivas.fill(1);
          window.ensureAutoDjDrumSeedPattern(trackRitmo, idPatron, Number(state.autoComposerIntensity) || 0.58);
        });
      }
      // Canción nueva → unos ciclos de APROXIMACIÓN RÁPIDA al tempo de SU banda
      // (run-bar): sin esto, con el cap 1.35 BPM/ciclo el tempo del sub-estilo
      // no llegaba en toda la canción (medido: lofi 4 recetas clavadas a 80.0).
      state.autoComposerTempoFastCycles = 4;
      // MÓVIL: SALTO directo al tempo de la receta. En un móvil con lag, los
      // resyncs del scheduler arman el candado de BPM (mobileBpmLockActive) una
      // y otra vez → el tempo quedaba CONGELADO en el valor de arranque (~120)
      // toda la sesión: "se oye muy lento" en géneros rápidos. Un salto único en
      // la frontera de canción es más barato para el scheduler que una rampa
      // continua — y el candado pasa a retener el tempo CORRECTO. Solo móvil
      // (desktop rampa bien); opt-out: window.MOBILE_TEMPO_SNAP = false.
      // TEMPO POR SUBGÉNERO (bug "los subgéneros siempre llevan el mismo BPM"): esto aplicaba la
      // fracción bpm de la receta (reel rápido, aire lento, balada≠cañera) SOLO EN MÓVIL — en
      // DESKTOP el bloque se saltaba, el tempo quedaba en el PUNTO MEDIO del género y todos los
      // subgéneros de TODOS los géneros sonaban al MISMO BPM ("todo suena igual/lento"). Ahora se
      // aplica también en desktop: snap limpio en la frontera de CANCIÓN (nueva canción = nuevo
      // tempo, corte de DJ).
      // La COPIA de la canción, no la cara de la tabla (2026-09-17): quien escribe el día en la copia
      // (VidaDePalimpsesto mueve la franja de tempo) quedaba mudo en el tempo. Para el resto de géneros la
      // copia lleva el mismo bpm que la cara, así que no cambia nada.
      aplicarTempoDeLaReceta(genre, state.autoComposerSongRecipe || recipe, state);
    }
    return state.autoComposerSongRecipe;
  }

  // Receta activa VÁLIDA para el género actual (o null). La consumen run-bar,
  // get-macro-phase-profile, macro-harmony-plan y refresh-managed-clip-midi.
  // BASE PRESTADA de la cara de fusión (2026-09-02): el género duro cuyo motor de
  // batería/rumble/textura toma la canción. '' fuera de fusión o sin cara con base.
  // Lo consultan kick-rumble, industrial-rumble-bed e industrial-texture para decidir
  // como si el género activo fuera ese (sin cambiar el género de verdad).
  window.fusionBaseActiva = function fusionBaseActiva() {
    const st = window.state || {};
    if (String(st.autoComposerGenre || '').toLowerCase() !== 'fusion') return '';
    const receta = st.autoComposerSongRecipe;
    return (receta && receta.genre === 'fusion' && receta.base) ? String(receta.base).toLowerCase() : '';
  };

  window.getActiveSongRecipe = function getActiveSongRecipe() {
    const st = window.state || {};
    const recipe = st.autoComposerSongRecipe;
    if (!recipe) return null;
    const currentGenre = String(st.autoComposerGenre || '').toLowerCase();
    if (recipe.genre && recipe.genre !== currentGenre) return null;
    return recipe;
  };

  const HISTORY_LIMIT = 3;

  function pushHistory(list, value) {
    list.push(value);
    while (list.length > HISTORY_LIMIT) list.shift();
  }

  // Elige una entrada del pool evitando las recientes y la actual; si no quedan
  // opciones nuevas, relaja la restricción para no devolver siempre lo mismo.
  // Persistencia del contador de canción (ver nota en el ++ de rerollAutoComposerSongVariation).
  const CLAVE_CONTADOR_CANCION = 'ngm.autoComposerSongCounter';
  let contadorYaRestaurado = false;
  function restaurarContadorDeCancion(state) {
    if (contadorYaRestaurado) return;
    contadorYaRestaurado = true;
    // Solo si el contador está a cero: si la sesión ya lleva canciones, manda la sesión.
    if ((state.autoComposerSongCounter | 0) !== 0) return;
    try {
      const guardado = Number(window.localStorage && window.localStorage.getItem(CLAVE_CONTADOR_CANCION));
      if (Number.isFinite(guardado) && guardado > 0) {
        state.autoComposerSongCounter = Math.round(guardado) % 100000;
        return;
      }
    } catch (_e) { window.RedDeFallos?.avisar(_e, "sin almacenamiento local (modo privado, sandbox): se sortea abajo"); }
    // CADA OYENTE, SU UNIVERSO (2026-10-03, el usuario: "con muchos usuarios oyendo música, ¿no oirán
    // todos la misma canción?"). Sí: la persistencia de arriba solo sirve al que ya vino. Un oyente
    // NUEVO (o una ventana privada) arrancaba en 0, y como la identidad de cada canción es
    // hash(género, nº), todos estrenaban la MISMA canción nº 1 de cada género, luego la nº 2…: misma
    // cara, forma, tonalidad y plan. Ahora el primer arranque cae en un punto al azar de la rueda y
    // desde ahí la rotación es la de siempre (nunca dos seguidas iguales). La fecha no valdría: todos
    // los del mismo día oirían lo mismo. El enlace de canción no cambia: lleva su `n` y fija el
    // contador antes de llegar aquí. Las sondas (navigator.webdriver) siguen en 0 para medir igual.
    const esUnaSonda = typeof navigator !== 'undefined' && navigator.webdriver === true;
    if (esUnaSonda) return;
    // AZAR DE VERDAD, a propósito (PLAN-DIEZ F5.2, 2026-11-03): el punto de partida de un oyente nuevo; sembrarlo
    // haría que todos estrenaran la misma canción. Con `?s=` o `?n=` no se llega aquí.
    state.autoComposerSongCounter = 1 + Math.floor(Math.random() * 99998);
  }
  function guardarContadorDeCancion(valor) {
    try {
      if (window.localStorage) window.localStorage.setItem(CLAVE_CONTADOR_CANCION, String(valor));
    } catch (_e) { window.RedDeFallos?.avisar(_e, "cuota llena o sin acceso: no es crítico"); }
  }

  function pickAvoiding(pool, recentList, currentValue) {
    if (!Array.isArray(pool) || pool.length === 0) return null;
    const avoid = new Set([...(recentList || []), currentValue].filter((v) => v != null));
    let candidates = pool.filter((v) => !avoid.has(v));
    if (candidates.length === 0) candidates = pool.filter((v) => v !== currentValue);
    if (candidates.length === 0) candidates = pool.slice();
    return candidates[Math.floor(azarDeReceta() * candidates.length)];
  }

  // Compatibilidad armónica entre dos tónicas (MIDI roots), estilo "harmonic
  // mixing"/Camelot a nivel de clase de altura (mod 12, agnóstico de modo). Sirve
  // para que al CAMBIAR DE GÉNERO la tonalidad entrante encaje con la saliente en
  // vez de saltar a una sin relación. Ventaja propia: ya conocemos la tonalidad
  // porque la generamos, así que no hay que estimarla (a diferencia de un DJ real).
  function rootHarmonicScore(fromRoot, toRoot) {
    if (!Number.isFinite(fromRoot) || !Number.isFinite(toRoot)) return 0;
    const interval = (((Math.round(toRoot) - Math.round(fromRoot)) % 12) + 12) % 12;
    if (interval === 0) return 3;                 // misma tonalidad
    if (interval === 5 || interval === 7) return 3; // 4ª/5ª = vecinos en el círculo de quintas
    if (interval === 3 || interval === 4 || interval === 8 || interval === 9) return 2; // relativa mayor/menor
    if (interval === 2 || interval === 10) return 1; // 2ª (cambio suave)
    return 0;
  }

  function setControlValue(id, value, eventName = 'input') {
    // POR LA TABLA DEL MOTOR (2026-09-24, paridad con el motor de Node): empujar el slider solo tenía
    // efecto si la UI escuchaba (src/ui/master-controls.js, fuera del perfil del motor): en Node la
    // compresión y el fuzz de la variación de cada canción se perdían (masterComp 0,6 y fuzz 0,08 de la
    // app contra los del género en Node). Lo mismo que migró el AutoDJ el 09-17 (ajustes-del-motor.js):
    // si el ajuste está en la tabla, se aplica al estado y la UI lo refleja por su suscripción.
    if (eventName === 'input' && Number.isFinite(Number(value)) && window.AjustesDelMotor
        && typeof window.setRangeValueWithInput === 'function' && window.AjustesDelMotor.ids().includes(id)) {
      window.setRangeValueWithInput(id, Number(value));
      return true;
    }
    const el = document.getElementById(id);
    if (!el || !Number.isFinite(Number(value))) return false;
    el.value = String(value);
    el.dispatchEvent(new Event(eventName, { bubbles: true }));
    return true;
  }

  function recipeSpaceShape(recipe) {
    const name = String(recipe?.name || '').toLowerCase();
    const energy = Number.isFinite(Number(recipe?.energy)) ? Number(recipe.energy) : 1;
    const intensity = Number.isFinite(Number(recipe?.intensity)) ? Number(recipe.intensity) : energy;
    const shape = { room: 1, wet: 1, delay: 1, comp: 1, fuzz: 1 };
    if (/balada|deep|dub|ambient|nocturno|abismo|intimo|ritual|camara|taqsim|meditativo|ballad|suave/.test(name)) {
      shape.room += 0.16;
      shape.wet += 0.22;
      shape.delay += 0.18;
      shape.comp -= 0.08;
      shape.fuzz -= 0.1;
    }
    if (/driving|peak|peaktime|martillo|rave|neuro|fiesta|club|uptempo|danza|shaabi|pesado|industrial/.test(name)) {
      shape.room -= 0.12;
      shape.wet -= 0.12;
      shape.delay -= 0.08;
      shape.comp += 0.12;
      shape.fuzz += 0.16;
    }
    // DUB: el ECO *ES* el género (el skank y la caja perdiéndose en la cola).
    // El bump genérico de arriba (+0.18) no se oía como dub — aquí el delay se
    // dispara de verdad (delayMix ~0.16→~0.35 y return al techo del clamp) y la
    // reverb acompaña. Solo la receta dub de reggae.
    // RAGGAMUFFIN ENTERO EN LA SALA DEL SOUND SYSTEM (2026-09-03, "más dub"): antes solo
    // sus caras 'dub' tenían eco; el resto sonaba seco como un secuenciador. Todo el
    // género recibe una versión moderada del bloque dub de abajo (que sigue disparando
    // a tope en las caras dub).
    if ((String(recipe?.genre || '').toLowerCase() === 'raggamuffin')
        && String(recipe?.subgenre || '').toLowerCase() !== 'dub') {
      shape.delay += 0.45; shape.wet += 0.12; shape.room += 0.10;
    }
    if (/^dub$/.test(name) || String(recipe?.subgenre || '').toLowerCase() === 'dub') {
      shape.delay += 0.95;
      shape.wet += 0.18;
    }
    // GOA: automatización tímbrica por cara (el usuario pide "filtros/delay que cuenten una
    // historia"). Cada subestilo mueve delay/reverb/dirt distinto → personalidad por canción.
    const subEstilo = String(recipe?.subgenre || '').toLowerCase();
    // TRANCE y HARDTECHNO — espacio por cara (07-29). Las caras nuevas de tranceFamily
    // (r350) y hardtechnoFamily (r352) nacieron SIN bloque aquí, y sin él una cara solo
    // mueve bpm/energía: el espacio sale plano y las canciones se parecen pese a tener
    // receta distinta. Es la misma trampa que ya se documentó con chillout ("la cara solo
    // movía bpm/energía"), y en la que caí al escribirlas.
    // En trance el ESPACIO es medio género —el breakdown vive de la reverb—; en hardtechno
    // pasa lo contrario, es seco y comprimido, salvo el hipnótico, donde el eco ES el
    // hipnotismo. (HARDTECHNO_SPACE: knob retirado el 2026-10-13.)
    if (subEstilo === 'tr-anthem')           { shape.wet += 0.18; shape.room += 0.12; }                        // sala grande, melodía al frente
      else if (subEstilo === 'tr-uplifting')   { shape.wet += 0.22; shape.room += 0.14; shape.delay += 0.15; }   // enorme, el clímax es el tema
      else if (subEstilo === 'tr-progressive') { shape.delay += 0.20; shape.wet += 0.14; shape.room += 0.10; }   // rodante, el eco construye
      else if (subEstilo === 'tr-vocal')       { shape.wet += 0.20; shape.room += 0.10; shape.comp -= 0.06; }    // íntimo y abierto, sin apretar
      else if (subEstilo === 'tr-tech')        { shape.wet -= 0.10; shape.delay -= 0.05; shape.comp += 0.12; }   // seco y duro, mirando al techno
      else if (subEstilo === 'tr-dream')       { shape.wet += 0.30; shape.room += 0.20; shape.delay += 0.25; shape.comp -= 0.10; }
    if (subEstilo === 'ht-schranz')          { shape.fuzz += 0.18; shape.comp += 0.14; shape.wet -= 0.12; }    // muro seco, sin sitio para aire
      else if (subEstilo === 'ht-hipnotico')   { shape.delay += 0.22; shape.wet += 0.04; shape.comp += 0.10; shape.fuzz += 0.14; }   // el eco ES el hipnotismo, pero sin lavar el golpe (11-22, «flojísimo»: +0,35 de eco y nada de fuzz)
      else if (subEstilo === 'ht-acid')        { shape.delay += 0.25; shape.fuzz += 0.12; }                      // la 303 con su eco
      else if (subEstilo === 'ht-industrial')  { shape.fuzz += 0.20; shape.room += 0.14; shape.comp -= 0.05; }   // nave, ruido y espacio
      else if (subEstilo === 'ht-groove')      { shape.wet += 0.10; shape.room += 0.10; shape.fuzz -= 0.06; }    // el que respira
      else if (subEstilo === 'ht-mainstage')   { shape.wet += 0.16; shape.room += 0.12; shape.comp += 0.10; }
      else if (subEstilo === 'ht-neorave')     { shape.wet += 0.14; shape.room += 0.10; shape.delay += 0.10; }   // el rave es abierto: piano y break con sala
      else if (subEstilo === 'ht-descontrol')  { shape.fuzz += 0.22; shape.comp += 0.10; shape.delay += 0.12; shape.wet -= 0.04; }   // sucio y apretado; el eco deja que los cortes suenen a vacío
    if (subEstilo === 'goa-forest')          { shape.delay += 0.50; shape.wet += 0.15; shape.room += 0.12; } // eco de dosel, cavernoso
      else if (subEstilo === 'goa-night')      { shape.wet += 0.20;   shape.delay += 0.30; shape.fuzz -= 0.15; } // reverberante y limpio
      else if (subEstilo === 'goa-oldschool')  { shape.delay += 0.40; shape.fuzz += 0.10; }                     // echo Roland + suciedad analógica
      else if (subEstilo === 'goa-melodic')    { shape.wet += 0.18;   shape.fuzz -= 0.10; }
    // PSYTRANCE: firma de espacio por cara.
    if (subEstilo === 'psy-fullon')           { shape.delay -= 0.06; shape.comp += 0.10; shape.wet -= 0.05; } // rodante seco y comprimido
      else if (subEstilo === 'psy-forest')      { shape.delay += 0.45; shape.wet += 0.15; shape.room += 0.12; } // orgánico cavernoso
      else if (subEstilo === 'psy-twilight')    { shape.wet += 0.14;   shape.delay += 0.10; }                   // medio, melódico
      else if (subEstilo === 'psy-dark')        { shape.delay += 0.20; shape.fuzz += 0.12; shape.comp += 0.08; } // oscuro y rápido
      else if (subEstilo === 'psy-progressive') { shape.wet += 0.18;   shape.room += 0.10; shape.fuzz -= 0.08; }
    // BREAKBEAT: firma de espacio por cara.
    if (subEstilo === 'breakbeat') {
      if (name === 'bigbeat')       { shape.comp += 0.14; shape.fuzz += 0.14; shape.wet -= 0.06; } // muro pesado, comprimido
      else if (name === 'funky')    { shape.wet += 0.10;  shape.room += 0.10; }                    // aire y groove
      else if (name === 'electro')  { shape.delay += 0.12; shape.wet -= 0.05; shape.fuzz += 0.08; } // seco y resonante
      else if (name === 'nuskool')  { shape.delay += 0.30; shape.wet += 0.08; }                    // delay al frente
      else if (name === 'oldskool') { shape.fuzz += 0.10;  shape.delay += 0.18; }                  // rave 92 crudo
    }
    // INDUSTRIAL: firma de espacio por cara.
    if (subEstilo === 'industrial') {
      if (name === 'rhythmic-noise')        { shape.fuzz += 0.18; shape.room += 0.12; shape.comp -= 0.06; } // textura ruidosa
      else if (name === 'power-electronics'){ shape.fuzz += 0.20; shape.wet -= 0.10; shape.comp += 0.10; } // muro seco
      else if (name === 'machine-techno')   { shape.delay -= 0.06; shape.comp += 0.12; }                    // seco y bailable
      else if (name === 'ebm')              { shape.delay += 0.18; shape.wet += 0.06; }                     // secuencia resonante
      else if (name === 'warehouse-dark')   { shape.room += 0.14; shape.wet += 0.08; }                      // nave con cola
    }
    // DUBSTEP: firma de espacio por cara.
    if (subEstilo === 'dubstep') {
      if (name === 'deep')          { shape.wet += 0.18; shape.room += 0.14; shape.delay += 0.12; } // espacioso sub-heavy
      else if (name === 'tearout')  { shape.fuzz += 0.18; shape.comp += 0.12; shape.wet -= 0.08; } // seco, sucio, comprimido
      else if (name === 'melodic')  { shape.wet += 0.16; shape.delay += 0.10; shape.fuzz -= 0.10; } // aireado, brillante
      else if (name === 'riddim')   { shape.delay += 0.14; shape.wet -= 0.05; shape.comp += 0.08; } // seco resonante
      else if (name === 'halftime') { shape.room += 0.12; shape.comp += 0.10; }                     // peso, sala grande
    }
    // CHILLOUT: firma de espacio por cara (caras 07-20).
    if (subEstilo === 'chillout') {
      if (name === 'triphop')              { shape.comp += 0.12; shape.fuzz += 0.06; shape.wet -= 0.06; } // boom-bap seco, grano de vinilo
      else if (name === 'balearic')        { shape.room += 0.12; shape.wet += 0.12; }                     // atardecer abierto, sala cálida
      else if (name === 'lounge')          { shape.wet += 0.10;  shape.delay += 0.12; shape.fuzz -= 0.08; } // terciopelo limpio con eco suave
      else if (name === 'nocturno-chill')  { shape.delay += 0.22; shape.wet += 0.10; }                    // noche con cola de delay
      else if (name === 'horizonte-chill') { shape.room += 0.10; shape.wet += 0.14; }                     // panorámico, aire
    }
    // NEWAGE: firma de espacio por cara (caras 07-20).
    if (subEstilo === 'newage') {
      if (name === 'meditacion' || name === 'oceano') { shape.wet += 0.20; shape.room += 0.16; shape.delay += 0.14; } // inmersión total
      else if (name === 'eter')                       { shape.wet += 0.22; shape.delay += 0.10; shape.fuzz -= 0.10; } // ingrávido cristalino
      else if (name === 'luz')                        { shape.wet += 0.14; shape.fuzz -= 0.12; }                      // brillante y limpio
      else if (name === 'santuario')                  { shape.room += 0.18; shape.delay += 0.20; }                    // piedra, eco de nave
    }
    // DARK: firma de espacio por cara.
    if (subEstilo === 'dark') {
      if (name === 'vacio' || name === 'espectral')        { shape.wet += 0.20; shape.room += 0.16; shape.delay += 0.10; } // dark-ambient/cinematic: reverb larga
      else if (name === 'ritual')                          { shape.delay += 0.28; shape.wet += 0.10; }                     // witchy: eco ritual
      else if (name === 'industrial' || name === 'marcha') { shape.fuzz += 0.14; shape.comp += 0.10; shape.wet -= 0.06; } // EBM/industrial: seco
    }
    // MINIMAL: firma de espacio por cara.
    if (subEstilo === 'minimal') {
      if (name === 'dub-minimal')     { shape.delay += 0.35; shape.wet += 0.14; shape.room += 0.10; } // dub techno: eco y sala
      else if (name === 'clicky')     { shape.wet -= 0.06; shape.delay -= 0.04; }                     // seco y micro
      else if (name === 'microhouse') { shape.wet += 0.06; shape.room += 0.06; }                      // groove con aire
      // hypnotic: neutro (el vacío ES la firma)
    }
    // DEEPHOUSE: firma de espacio por cara (cálido y espacioso).
    if (subEstilo === 'deephouse') {
      if (name === 'dubby')       { shape.delay += 0.30; shape.wet += 0.16; shape.room += 0.12; } // dub-house: eco cálido
      else if (name === 'lounge') { shape.wet += 0.14; shape.room += 0.12; }                       // salón espacioso
      else if (name === 'deep')   { shape.wet += 0.10; shape.room += 0.08; }                        // profundo
      // soulful: cálido pero presente (neutro)
    }
    // URBANO: firma de espacio por subgénero.
    if (subEstilo === 'reggaeton')      { shape.comp += 0.12; shape.wet -= 0.06; shape.delay -= 0.05; } // perreo frontal, seco y punchy
      else if (subEstilo === 'afrobeats') { shape.room += 0.12; shape.wet += 0.10; shape.comp -= 0.06; }  // percusión seca con aire
      else if (subEstilo === 'hiphop')    { shape.room += 0.10; shape.wet += 0.08; shape.delay += 0.06; shape.fuzz -= 0.06; } // boom-bap cálido, muestreo con aire de sala
      else if (subEstilo === 'trap')      { shape.comp += 0.10; shape.delay += 0.10; shape.wet -= 0.04; } // 808 apretado + cola de hi-hat/cuerdas
      else if (subEstilo === 'drill')     { shape.comp += 0.12; shape.wet -= 0.08; shape.delay -= 0.04; shape.fuzz += 0.06; }
    // GYPSY SWING (manouche): club acústico cálido, sin distorsión. Algo de sala y cola en
    // el solo (violín/clarinete) pero cuerpo seco y presente (la pompe al frente).
    if (subEstilo === 'manouche') {
      shape.room += 0.10; shape.wet += 0.08; shape.delay += 0.06; shape.fuzz -= 0.14; shape.comp += 0.04;
    }
    // ACÚSTICOS DE BANDA (jazz/funk/soul/blues/bossa/salsa/latin/flamenco): firma de espacio por
    // cara. Sello común acústico —fuzz a la baja (sin distorsión), sala natural— variando entre la
    // INTIMIDAD (balada/bolero/bachata/soleá lentos: más sala, cola y aire) y el CALOR de la pista
    // (bebop/salsa-dura/timba/bulería rápidos: más compresión, secos y al frente). Gate !ampFamily:
    // separa del rock, que comparte el subgénero 'classic' (classic-funk vs classic-rock) y ya tiene
    // su ROCK_SPACE debajo.
    if (!(recipe && recipe.ampFamily)) {
      // JAZZ
      if (subEstilo === 'ballad')      { shape.room += 0.16; shape.wet += 0.18; shape.delay += 0.10; shape.comp -= 0.06; shape.fuzz -= 0.12; } // club íntimo, cola larga
      else if (subEstilo === 'bebop')  { shape.comp += 0.12; shape.wet -= 0.04; shape.fuzz -= 0.10; }                                          // en vivo, directo y apretado
      else if (subEstilo === 'cool')   { shape.room += 0.10; shape.wet += 0.10; shape.fuzz -= 0.12; }                                          // terso, aireado
      else if (subEstilo === 'swing')  { shape.room += 0.08; shape.comp += 0.04; shape.fuzz -= 0.10; }                                         // sala de baile
      // BOSSA
      else if (subEstilo === 'bossa')  { shape.room += 0.10; shape.wet += 0.12; shape.delay += 0.06; shape.comp -= 0.04; shape.fuzz -= 0.14; } // suave, cálido, brasileño
      // BLUES (admite algo de grano: fuzz baja menos)
      else if (subEstilo === 'blues')  { shape.room += 0.10; shape.wet += 0.10; shape.fuzz -= 0.06; }                                          // sala con cuerpo
      // SOUL / FUNK
      else if (subEstilo === 'soul')   { shape.room += 0.10; shape.wet += 0.10; shape.comp += 0.04; shape.fuzz -= 0.10; }                      // Motown cálido
      else if (subEstilo === 'classic' || subEstilo === 'pfunk' || subEstilo === 'jazzfunk' || subEstilo === 'disco') { shape.comp += 0.10; shape.wet -= 0.04; shape.fuzz -= 0.06; } // funk apretado "on the One"
      // SALSA
      else if (subEstilo === 'dura' || subEstilo === 'timba' || subEstilo === 'guaracha') { shape.comp += 0.12; shape.wet -= 0.05; shape.fuzz -= 0.06; } // caliente, brass al frente
      else if (subEstilo === 'romantica' || subEstilo === 'bolero') { shape.room += 0.14; shape.wet += 0.16; shape.delay += 0.08; shape.fuzz -= 0.12; } // baladístico, sala amplia
      else if (subEstilo === 'son' || subEstilo === 'mambo' || subEstilo === 'songo') { shape.room += 0.08; shape.comp += 0.06; shape.fuzz -= 0.08; } // salón de baile
      else if (subEstilo === 'chacha') { shape.room += 0.08; shape.wet += 0.06; shape.fuzz -= 0.08; }
      // LATIN
      else if (subEstilo === 'cumbia' || subEstilo === 'merengue') { shape.comp += 0.08; shape.room += 0.06; shape.fuzz -= 0.06; } // fiesta seca y rítmica
      else if (subEstilo === 'bachata') { shape.room += 0.12; shape.wet += 0.12; shape.delay += 0.08; shape.fuzz -= 0.10; } // guitarra con cola, romántica
      // FLAMENCO
      else if (subEstilo === 'solea' || subEstilo === 'fandango') { shape.room += 0.14; shape.wet += 0.14; shape.delay += 0.06; shape.fuzz -= 0.10; } // cante jondo, tablao con aire
      else if (subEstilo === 'buleria' || subEstilo === 'alegrias') { shape.comp += 0.10; shape.room += 0.06; shape.wet -= 0.03; shape.fuzz -= 0.06; } // festero, palmas secas al frente
      else if (subEstilo === 'rumba' || subEstilo === 'tangos') { shape.room += 0.08; shape.comp += 0.04; shape.fuzz -= 0.06; } // rumbero, cuerpo medio
    }
    // ROCK: firma de espacio por cara (rockFamily ya trae subgenre; solo faltaba el espacio).
    // Gateado por recipe.ampFamily (marca exclusiva de la familia rock) para no pisar el
    // 'ballad'/'blues' de jazz.
    if (recipe && recipe.ampFamily) {
      if (subEstilo === 'garage')                          { shape.fuzz += 0.14; shape.wet -= 0.06; shape.room -= 0.06; } // seco y crudo
      else if (subEstilo === 'hard' || subEstilo === 'stoner') { shape.comp += 0.12; shape.fuzz += 0.12; shape.wet -= 0.05; } // apretado, comprimido
      else if (subEstilo === 'arena' || subEstilo === 'classic') { shape.room += 0.14; shape.wet += 0.12; shape.delay += 0.08; } // reverberante, estadio
      else if (subEstilo === 'indie' || subEstilo === 'blues')   { shape.room += 0.08; shape.wet += 0.08; }                  // aire medio
    }
    // DISCO y LOFI (2026-10-29, caras propias; nombres únicos en el catálogo): la sala de la orquesta de
    // Filadelfia frente al bolsillo seco del disco-funk y el eco espacial de la cósmica; el polvo de sampler del
    // boom-bap frente a la cola larga de la lluvia.
    if (name === 'philadelphia' || name === 'salsoul') { shape.room += 0.14; shape.wet += 0.12; }                    // el sonido de Filadelfia: cuerdas con sala
      else if (name === 'funk-chic')     { shape.comp += 0.12; shape.wet -= 0.06; shape.fuzz -= 0.06; }              // seco y en el bolsillo
      else if (name === 'eurodisco')     { shape.comp += 0.08; shape.delay += 0.10; }
      else if (name === 'cosmica')       { shape.delay += 0.30; shape.wet += 0.16; }                                  // el eco de la órbita
    if (name === 'boom-bap-lento' || name === 'cinta-pianet') { shape.fuzz += 0.10; shape.comp += 0.06; shape.wet -= 0.04; } // polvo de sampler, seco
      else if (name === 'lluvia')        { shape.room += 0.16; shape.wet += 0.18; shape.delay += 0.12; }
      else if (name === 'jazzhop' || name === 'chillhop-guitarra') { shape.room += 0.08; shape.wet += 0.06; }
    // TRANCE (trance/edm): firma de espacio por cara.
    if (subEstilo === 'tr-anthem' || subEstilo === 'tr-fullon')   { shape.wet += 0.16; shape.room += 0.12; shape.delay += 0.10; } // épico, grande
      else if (subEstilo === 'tr-oscuro' || subEstilo === 'tr-forest') { shape.delay += 0.20; shape.fuzz += 0.08; }               // oscuro
      else if (subEstilo === 'tr-minimal')                          { shape.wet -= 0.05; shape.delay -= 0.04; }
    // TECHNO (techno/hardtechno): firma de espacio por cara.
    if (subEstilo === 'tk-peaktime' || subEstilo === 'tk-warehouse' || subEstilo === 'tk-push') { shape.comp += 0.10; shape.wet -= 0.06; shape.delay -= 0.05; } // seco, driving de nave
      else if (subEstilo === 'tk-deepdub')                          { shape.wet += 0.16; shape.delay += 0.18; shape.room += 0.10; } // dub techno espacioso
      else if (subEstilo === 'tk-melodica')                         { shape.wet += 0.14; shape.room += 0.08; }                    // melódico con aire
      else if (subEstilo === 'tk-hipnotico')                        { shape.delay += 0.10; }                                      // el eco hace girar el metal (09-17)
      else if (subEstilo === 'tk-bunker')                           { shape.comp += 0.08; shape.wet -= 0.04; shape.fuzz += 0.06; }
    // HOUSE / DNB / EDM — espacio por cara (2026-08-23, oído: "las canciones del género
    // se parecen; se podrían cambiar efectos según la canción"). Eran los TRES electrónicos
    // que quedaban sin bloque propio: sus caras solo movían bpm/energía y el regex genérico
    // (±0,1) — la misma trampa documentada con chillout y con las caras de trance r350.
    // Knobs: HOUSE_SPACE / DNB_SPACE / EDM_SPACE = false.
    if (subEstilo === 'hs-deep')         { shape.wet += 0.18; shape.room += 0.12; shape.delay += 0.10; shape.comp -= 0.06; } // sótano cálido y hondo
      else if (subEstilo === 'hs-classic') { shape.comp += 0.10; shape.wet -= 0.05; }                                          // pistón seco de Chicago
      else if (subEstilo === 'hs-soulful') { shape.wet += 0.14; shape.room += 0.08; shape.comp -= 0.04; }                      // góspel con aire
      else if (subEstilo === 'hs-peak')    { shape.comp += 0.12; shape.wet += 0.08; shape.delay -= 0.05; }
      else if (subEstilo === 'hs-melodic') { shape.wet += 0.16; shape.room += 0.10; shape.delay += 0.18; shape.comp += 0.04; } // melodic house (10-13): sala ancha y eco largo del arpegio
    if (subEstilo === 'dnb-liquid')        { shape.wet += 0.22; shape.room += 0.14; shape.delay += 0.15; shape.comp -= 0.06; } // líquido: pads y eco
      else if (subEstilo === 'dnb-neuro')    { shape.comp += 0.14; shape.fuzz += 0.14; shape.wet -= 0.10; }                      // seco y mordiente
      else if (subEstilo === 'dnb-jungle')   { shape.delay += 0.25; shape.wet += 0.10; shape.fuzz += 0.08; }                     // eco 94, dub de sound system
      else if (subEstilo === 'dnb-halftime') { shape.room += 0.14; shape.wet += 0.12; shape.comp += 0.06; }                      // pesado y cavernoso
      else if (subEstilo === 'dnb-jumpup')   { shape.comp += 0.10; shape.fuzz += 0.10; shape.wet -= 0.06; }
    if (subEstilo === 'edm-bigroom')      { shape.room += 0.16; shape.wet += 0.14; shape.comp += 0.12; }                    // estadio: enorme Y apretado
      else if (subEstilo === 'edm-future')  { shape.wet += 0.12; shape.delay += 0.12; shape.comp -= 0.04; }                   // brillante y elástico
      else if (subEstilo === 'edm-festival'){ shape.wet += 0.18; shape.room += 0.12; shape.delay += 0.10; }                   // manos arriba, todo aire
      else if (subEstilo === 'edm-electro') { shape.fuzz += 0.14; shape.comp += 0.12; shape.wet -= 0.08; }                    // sucio y frontal
      else if (subEstilo === 'edm-melodic') { shape.wet += 0.20; shape.room += 0.12; shape.delay += 0.15; shape.comp -= 0.06; } // el clímax es la melodía
      else if (subEstilo === 'edm-bounce')  { shape.comp += 0.14; shape.wet -= 0.06; shape.delay -= 0.05; }
    // HARD (gabber/hardcore): firma por cara — rescata rotterdam/doom (antes mudos) y corrige el
    // aire perdido de rave (el regex genérico lo secaba mal).
    if (subEstilo === 'hard') {
      if (name === 'martillo' || name === 'rotterdam' || name === 'uptempo') { shape.comp += 0.12; shape.fuzz += 0.14; shape.wet -= 0.08; shape.delay -= 0.05; } // muro seco frontal
      else if (name === 'rave' || name === 'happy-hardcore' || name === 'uk-hardcore') { shape.wet += 0.28; shape.room += 0.16; shape.delay += 0.20; } // aire rave (refuerzo: el regex genérico /rave/ lo secaba antes)
      else if (name === 'early-rave') { shape.delay += 0.30; shape.wet += 0.22; }                     // hoover 92 con eco (idem, vence al genérico)
      else if (name === 'doom')       { shape.room += 0.14; shape.wet += 0.12; shape.delay += 0.08; } // cavernoso lento
    }
    // SYNTHWAVE: firma por cara.
    if (subEstilo === 'synthwave') {
      if (name === 'neon-noir' || name === 'vhs-ballad' || name === 'night-drive') { shape.wet += 0.16; shape.room += 0.12; shape.delay += 0.10; } // reverberante VHS
      else if (name === 'outrun' || name === 'arcade-chase') { shape.comp += 0.10; shape.fuzz += 0.10; shape.wet -= 0.05; } // persecución seca
      // retro-anthem: neutro (épico medio)
    }
    // AIRE (caras 'calma' de celta y arabic: sean-nós/caoineadh/alala/harp-air + taqsim/saba):
    // eco de iglesia de piedra / espacio meditativo en las caras íntimas; jig/reel/maqam rítmico
    // siguen SECOS. Solo shape.delay persiste robusto aguas abajo, así que es el lever elegido.
    // Cubre los DOS géneros de referencia (celta + arabic) de una vez.
    if (recipe && recipe.calma === true) {
      shape.delay += 0.25;
    }
    shape.comp *= 0.9 + intensity * 0.12;
    shape.fuzz *= 0.85 + intensity * 0.18;
    return shape;
  }
  // Exportada: apply-mix-enhancements escala su tone.delayMix con la forma de la
  // RECETA activa — sin esto, la re-aplicación del tone por género arrastraba el
  // eco del dub de vuelta al valor plano (medido 0.46→0.22).
  window.getRecipeSpaceShape = recipeSpaceShape;

  function applySongSpaceVariation(genre, recipe, state) {
    const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
    // CLAVE VIRTUAL (07-29): sueño y órbita se reescriben a 'ingravidez' en el setter
    // —heredan sus ~500 lookups a propósito—, así que aquí llegaba SIEMPRE 'ingravidez' y
    // el perfil de espacio propio de sueño no se aplicaba nunca: estaba escrito
    // (reverb 0.88, delay 0.42, o sea "menos eco, que es para dormir") y el que sonaba era
    // el de ingravidez (0.92 / 0.66) — un 57% más de delay del que se quiso. Es el mismo
    // fallo de clave que el `dnb`: una entrada para un nombre que el lookup nunca recibe.
    // Para el TONO esto ya estaba resuelto (toneGenreKey en apply-genre-immediate); aquí
    // faltaba. Solo se usa si el perfil virtual EXISTE, así que órbita —que no lo tiene—
    // sigue con el de ingravidez, como hasta ahora.
    const perfilesRetorno = window.AUTO_COMPOSER_RETURN_PROFILES || {};
    const st = window.state || {};
    const claveEspacio = (st.autoComposerSuenoMode && perfilesRetorno.sueno) ? 'sueno'
      : ((st.autoComposerOrbitaMode && perfilesRetorno.orbita) ? 'orbita' : genre);
    const returns = perfilesRetorno[claveEspacio] || perfilesRetorno.mixed || {};
    const perfilesMaster = window.AUTO_COMPOSER_MASTER_FX_PROFILES || {};
    const master = perfilesMaster[(st.autoComposerOrbitaMode && perfilesMaster.orbita) ? 'orbita' : genre]
      || perfilesMaster.mixed || {};
    const tone = (window.AUTO_COMPOSER_TONE_PROFILES || {})[genre]
      || (window.AUTO_COMPOSER_TONE_PROFILES || {}).mixed || {};
    const counter = Number(state.autoComposerSongCounter) || 0;
    const variant = ((counter % 5) + 5) % 5;
    const spread = [-0.16, -0.07, 0.04, 0.11, 0.18][variant] || 0;
    const shape = recipeSpaceShape(recipe);

    const reverb = clamp((Number(returns.reverb) || 0.35) * shape.wet * (1 + spread), 0.04, 0.95);
    const delayReturn = clamp((Number(returns.delay) || 0.25) * shape.delay * (1 - spread * 0.35), 0.02, 0.8);
    const delayMix = clamp((Number(tone.delayMix) || 0.16) * shape.delay * (1 + spread * 0.25), 0, 0.6);
    const comp = clamp((Number(master.comp ?? tone.comp) || 0.5) * shape.comp, 0.05, 1);
    const fuzz = clamp((Number(master.fuzz ?? tone.fuzz) || 0.12) * shape.fuzz, 0, 0.5);

    setControlValue('returnReverbLevel', reverb);
    setControlValue('returnDelayLevel', delayReturn);
    setControlValue('delayMix', delayMix);
    setControlValue('masterComp', comp);
    setControlValue('masterFuzz', fuzz);

    const fv = tone.freeverb || null;
    if (fv && fv.enabled) {
      const freeverbBtn = document.getElementById('freeverbEnableBtn');
      if (freeverbBtn && !state.freeverbEnabled) freeverbBtn.click();
      const roomSize = clamp((Number(fv.roomSize) || 0.5) * shape.room * (1 + spread * 0.25), 0.05, 0.99);
      const wet = clamp((Number(fv.wet) || 0.2) * shape.wet * (1 + spread * 0.35), 0, 0.95);
      setControlValue('freeverbRoomSize', roomSize);
      setControlValue('freeverbDamping', clamp(Number(fv.damping) || 0.35, 0, 1));
      setControlValue('freeverbWet', wet);
      setControlValue('freeverbDry', clamp(Number(fv.dry) || 0.75, 0, 1));
    }

    const variation = {
      variant,
      reverb: Number(reverb.toFixed(3)),
      delay: Number(delayReturn.toFixed(3)),
      delayMix: Number(delayMix.toFixed(3)),
      comp: Number(comp.toFixed(3)),
      fuzz: Number(fuzz.toFixed(3)),
    };
    state.autoComposerSongSpace = variation;
    return variation;
  }

  // Bancos que NO deben tocar la melodía lead (bajos y percusión): si caen en el
  // fallback desde GENRE_BANKS, los filtramos para no poner un contrabajo o una
  // conga como "lead".
  const NON_LEAD_BANKS = new Set([
    "bass-electric", "upright-bass", "conga", "bongo", "djembe",
    "timpani", "drums-808", "drums-acoustic",
    "metal-perc", "darbuka", "framedrum", "finger-cymbals",
  ]);

  // TIMBRE POR CARA (2026-09-09, "no se parecen mucho a lo que dicen las caras"). 222 de las 430
  // caras no declaran solista, y el sorteo era por CANCIÓN: dos caras distintas del mismo género
  // salían con el mismo instrumento la mitad de las veces, y el oído reconoce el timbre antes que
  // las notas. La CARA elige una ventana de dos timbres de la paleta curada (determinista por su
  // nombre) y la canción sortea dentro: identidad de cara Y variedad entre canciones.
  // Knob: window.TIMBRE_POR_CARA = false. Devuelve la paleta intacta si no hay cara o es corta.
  function ventanaDeTimbrePorCara(paleta, receta) {
    if (!Array.isArray(paleta) || paleta.length < 3 || !receta) return paleta;
    const nombreCara = String(receta.name || receta.subgenre || '');
    if (!nombreCara) return paleta;
    let h = 0;
    for (let i = 0; i < nombreCara.length; i += 1) h = (Math.imul(h, 31) + nombreCara.charCodeAt(i)) >>> 0;
    const inicio = h % paleta.length;
    return [paleta[inicio], paleta[(inicio + 1) % paleta.length]];
  }

  function getLeadPalette(genreKey) {
    // MODO SUEÑO: solo timbres sostenidos y suaves, aptos para dormir. Sin flauta/piano
    // como lead: incluso filtrados tienden a pinchar por encima del colchón.
    if (genreKey === 'ingravidez' && typeof window.isIngravidezSleepMode === 'function'
        && window.isIngravidezSleepMode()) {
      return ['cello', 'harp', 'cello', 'violin', 'cello', 'harp'];
    }
    // MODO ÓRBITA: lead SIEMPRE synth SIDERAL — jamás un banco acústico (oído 07-06:
    // "las flautas suenan muy terrenales"). Cada receta trae su propia paleta
    // (leadPool) alineada con su carácter. La paleta se lee de la receta VIVA: desde el
    // arco de misión (08-24) la receta ya no es ORBITA_RECIPES[n % len] sino la que
    // dicta la fase, y este bloque seguía indexando con la fórmula vieja — dos relojes:
    // la canción 0 tocaba la receta 'rave' con la paleta de 'profunda' (shimmer/darkpad).
    // Solo cae a la fórmula si la receta activa no es de órbita. Ver src/audio/orbita-mode.js.
    if (genreKey === 'ingravidez' && typeof window.isIngravidezOrbitaMode === 'function'
        && window.isIngravidezOrbitaMode()) {
      const recetasOrbita = Array.isArray(window.ORBITA_RECIPES) ? window.ORBITA_RECIPES : [];
      const recetaViva = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
      const cancionOrbita = Math.abs(Number((window.state || {}).autoComposerSongCounter) || 0);
      const recetaOrbita = (recetaViva && /^orbita-/.test(String(recetaViva.name || '')))
        ? recetaViva
        : (recetasOrbita.length ? recetasOrbita[cancionOrbita % recetasOrbita.length] : null);
      if (recetaOrbita && Array.isArray(recetaOrbita.leadPool) && recetaOrbita.leadPool.length) {
        // EL LEAD NO ES EL BAJO (2026-09-29, diagnóstico de orbital: "lead y bajo el mismo 303 en
        // rave"). orbita-rave lleva bassBank 'acid' y 'acid' en su paleta de lead: una de cada tres
        // canciones rave la misma 303 arriba y abajo, dos líneas del mismo timbre que se tapan. Se
        // quita del sorteo el banco del bajo de la receta (si queda alguno).
        const bajoDeLaReceta = String(recetaOrbita.bassBank || '');
        const sinElBajo = recetaOrbita.leadPool.filter((banco) => banco !== bajoDeLaReceta);
        if (bajoDeLaReceta && sinElBajo.length) return sinElBajo;
        return recetaOrbita.leadPool.slice();
      }
      return ['orbita-bleep', 'orbita-baliza', 'orbita-modem', 'orbita-bloop'];
    }
    // PALETA POR CARA (09-09): si la receta viva del género declara `leadPool`, manda
    // sobre la paleta curada del género — es lo que órbita tenía en exclusiva y ahora
    // puede usar cualquier familia (dark la estrena: la cara ritual no canta con el mismo
    // timbre que la marcha). Solo la receta del MISMO género (la de la canción anterior
    // de otro género no vale) y solo si declara la lista.
    const recetaVivaLead = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    if (recetaVivaLead && String(recetaVivaLead.genre || '').toLowerCase() === String(genreKey || '').toLowerCase()
        && Array.isArray(recetaVivaLead.leadPool) && recetaVivaLead.leadPool.length) {
      const poolCara = recetaVivaLead.leadPool.filter((b) => !NON_LEAD_BANKS.has(b));
      if (poolCara.length) return poolCara;
    }
    let curated = GENRE_LEAD_PALETTE[genreKey];
    // EL SOLISTA NO ES LA SEGUNDA VOZ (2026-09-29, censo de asiandub: TIMBRE-DUPLICADO en 2 de 7 —
    // meditacion y steppers con el ney de solista Y de segunda voz, 62 compases sonando como una
    // sola). El ney es la identidad de `instrument` en asiandub (declarado en el mapa), así que sale
    // del sorteo del solista. El mismo cruce existe en otros 19 géneros (trance/goa/dnb con pluck,
    // country con banjo, balkan con violín, lofi con piano…): la regla es general, pero se ENCIENDE
    // por género, uno a uno y a oído. Knob: window.SOLISTA_NO_ES_LA_SEGUNDA_VOZ = false (apaga) o
    // un array de géneros (sustituye la lista).
    const PISTAS_DE_SEGUNDA_VOZ = { asiandub: ['instrument'] };
    const generosSinDuplicar = Array.isArray(window.SOLISTA_NO_ES_LA_SEGUNDA_VOZ)
      ? window.SOLISTA_NO_ES_LA_SEGUNDA_VOZ : Object.keys(PISTAS_DE_SEGUNDA_VOZ);
    const generoDelSolista = String(genreKey || '').toLowerCase();
    if (window.SOLISTA_NO_ES_LA_SEGUNDA_VOZ !== false && Array.isArray(curated)
        && generosSinDuplicar.includes(generoDelSolista)
        && typeof window.getGenreTrackInstrument === 'function') {
      const segundasVoces = new Set((PISTAS_DE_SEGUNDA_VOZ[generoDelSolista] || ['instrument']).map((pista) => {
        try { return window.getGenreTrackInstrument(genreKey, pista); } catch (e) { return null; }
      }).filter(Boolean));
      // SE SUSTITUYE, NO SE QUITA: la ventana de timbre por cara (ventanaDeTimbrePorCara) elige dos
      // entradas consecutivas según el LARGO de la paleta, y quitar una movía la ventana de todas las
      // caras (probado: el erhu pasó a solista en 4 de 7 canciones y el sitar en 0). En su hueco va
      // el solista titular del género (la primera entrada que no es una segunda voz).
      const titular = curated.find((banco) => !segundasVoces.has(banco));
      if (segundasVoces.size && titular) curated = curated.map((banco) => (segundasVoces.has(banco) ? titular : banco));
    }
    // El filtro anti-percusión también aplica a la paleta CURADA: world/latin incluían
    // conga/bongo/djembe y el sorteo podía fijar percusión como sessionLeadBank → la
    // melodía del lead sonaba con samples de conga pitcheados.
    if (Array.isArray(curated) && curated.length) {
      const curatedMelodic = curated.filter((b) => !NON_LEAD_BANKS.has(b));
      if (curatedMelodic.length) return curatedMelodic;
      return curated.slice();
    }
    const genreBanks = window.AUTO_COMPOSER_GENRE_BANKS && window.AUTO_COMPOSER_GENRE_BANKS[genreKey];
    if (Array.isArray(genreBanks) && genreBanks.length) {
      const melodic = genreBanks.filter((b) => !NON_LEAD_BANKS.has(b));
      if (melodic.length) return melodic;
    }
    const identity = window.AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY && window.AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[genreKey];
    if (identity) {
      const presetPool = [identity.fallbackPreset, ...(identity.altPresets || [])].filter(Boolean);
      if (presetPool.length) return presetPool;
    }
    return null;
  }

  // Arquetipos de carácter de la fusión banda×electrónico para UNA canción:
  // "grave" = banda con sub electrónico debajo (sin 4x4); "club" = beat electrónico
  // protagonista; "sutil" = fusión mínima, casi banda pura. Los pesos multiplican
  // el allowance por rol en getFusionLayerAllowance (genre-fusion.js).
  const FUSION_SONG_RECIPE_ARCHETYPES = [
    { name: 'grave', subWeight: 1, beatWeight: 0.35, pumpWeight: 0.6 },
    { name: 'club', subWeight: 0.8, beatWeight: 1, pumpWeight: 1 },
    { name: 'sutil', subWeight: 0.55, beatWeight: 0.2, pumpWeight: 0.35 },
  ];

  function rerollFusionSongRecipe(state) {
    const fusion = (typeof window.getGenreFusion === 'function') ? window.getGenreFusion() : null;
    if (!fusion || !fusion.active) {
      state.autoComposerFusionSongRecipe = null;
      return;
    }
    const archetype = FUSION_SONG_RECIPE_ARCHETYPES[
      Math.floor(dadoDeIdentidad(state.autoComposerGenre, state.autoComposerSongCounter, 'arquetipo-de-fusion')() * FUSION_SONG_RECIPE_ARCHETYPES.length)
    ];
    state.autoComposerFusionSongRecipe = { ...archetype };
  }

  // LA SILUETA DE LA CARA (2026-09-09, el usuario: "el house progresivo no parece lo que debería,
  // y pasará con casi todas las caras"). Tenía razón, y la causa era de ORDEN: la forma de canción
  // se aplica en la frontera (aplicarFormaAutomaticaDeCancion) ANTES de elegir la cara, así que
  // todas las caras de un género compartían silueta por muy distintos que fueran su tempo, su
  // timbre y su batería. Y un progressive house ES su forma. Ya con la cara en la mano:
  //   · si declara `formaCancion` válida, manda (las diez de house);
  //   · si no, se DERIVA de la lista de formas de SU GÉNERO indexando por el nombre de la cara, así
  //     cada una tiene silueta estable y distinta de sus hermanas sin salirse del idioma. Escribir
  //     423 siluetas a mano habría sido inventar.
  // El usuario que fija la forma a mano manda por encima.
  // OJO CON EL NOMBRE: `forma` YA existía en las caras de trance con otro significado (la forma del
  // ARPEGIO: up/updown/octava). Por eso el campo de silueta se llama `formaCancion`.
  function aplicarSiluetaDeLaCara(songRecipe, genre, estado) {
    if (!songRecipe || !estado) return;
    if (estado.__songFormElegidaPorUsuario === true) return;
    const validas = window.AUTO_COMPOSER_VALID_SONG_FORM_IDS || new Set(['auto']);
    const nombreCara = String(songRecipe.name || songRecipe.subgenre || '');
    let elegida = null;
    let origen = '';
    if (typeof songRecipe.formaCancion === 'string' && validas.has(songRecipe.formaCancion)) {
      elegida = songRecipe.formaCancion;
      origen = 'cara ' + nombreCara;
    } else if (nombreCara && typeof window.formasDeGenero === 'function') {
      const lista = window.formasDeGenero(genre).filter((f) => validas.has(f));
      if (lista.length > 1) {
        let h = 0;
        for (let i = 0; i < nombreCara.length; i += 1) h = (Math.imul(h, 31) + nombreCara.charCodeAt(i)) >>> 0;
        // LA FORMA ROTA CON LA BOLSA (2026-10-03, el usuario: "parece siempre la misma canción, mismas
        // melodías…" en minimal). Con la forma fija por nombre, cada dub-techno era techno-peak-time de
        // 64 compases: el break en el mismo sitio, los mismos momentos, aunque cambiaran las notas. La
        // cara ya fija el timbre; si además fija la arquitectura, volver a ella es volver a la canción.
        // Ahora la fase sigue saliendo del nombre (las hermanas siguen siendo distintas entre sí) y se
        // le suma la VUELTA de la bolsa de caras (nº de canción ÷ caras del género): una cara vuelve una
        // vez por vuelta, así que cada vez que vuelve trae la forma siguiente de su género. Sigue siendo
        // determinista por (género, nº): el enlace de canción reproduce también la forma.
        // Knob: window.FORMA_ROTA_CON_LA_BOLSA = false (la forma fija por cara, la de antes).
        // La fase, por la POSICIÓN de la cara en su familia y no por el hash del nombre: medido en minimal,
        // el hash dejaba 6 de 7 caras en techno-peak-time y sin-respiro no salía nunca. Por posición, las
        // hermanas se reparten las formas a partes iguales en cada vuelta.
        const pool = poolDeCarasDelGeneroVivo(genre, estado) || RECIPE_FAMILIES[GENRE_RECIPE_FAMILY[genre]] || [];
        const rota = window.FORMA_ROTA_CON_LA_BOLSA !== false && pool.length > 1;
        const posicion = pool.findIndex((receta) => receta.name === songRecipe.name);
        const contador = Math.abs(Number(estado.autoComposerSongCounter) || 0);
        const vuelta = rota ? Math.floor(contador / pool.length) : 0;
        elegida = lista[((rota && posicion >= 0 ? posicion : h) + vuelta) % lista.length];
        origen = 'cara ' + nombreCara + (vuelta ? ' (derivada, vuelta ' + vuelta + ')' : ' (derivada)');
      }
    }
    if (elegida) {
      estado.autoComposerSongForm = elegida;
      estado.__songFormOrigen = origen;
      // Para que el perfil del género no la pise a mitad de canción (aplicarFormaAutomatica, FORMA_DE_LA_CARA_MANDA).
      estado.__songFormDeLaCaraContador = estado.autoComposerSongCounter;
    }
  }

  // EL SOLISTA DE LA VUELTA (2026-10-04, el usuario: "mismo sonido, mismos timbres" en minimal). La cara
  // cierra su solista, y una cara que vuelve sonaba con el mismo instrumento cada vez. Si declara
  // `leadsAfines` (timbres de su mismo referente), la primera vuelta suena su `lead` de siempre y cada vuelta
  // de la bolsa (nº de canción ÷ caras del género, la misma que rota la forma) trae el siguiente. Va sobre la
  // COPIA de la receta, como la voz cruzada de fusión (si fusión ya cruzó, no se toca). Determinista por
  // (género, nº).
  const GENEROS_DE_LEAD_INTERCAMBIABLE = /^(trance|house|techhouse|edm|synthwave|drumandbass|breakbeat|dubstep|hardtechno|techno)$/;
  const VOCES_AFINES_DE_CLUB = {
    supersaw: ['wt-lead', 'fm-brass-80s'], lead: ['wt-lead', 'supersaw'], 'wt-lead': ['lead', 'fm-brass-80s'],
    pluck: ['wt-pluck', 'wt-lead'], 'wt-pluck': ['pluck', 'wt-lead'], hoover: ['distorted', 'wt-lead'], distorted: ['hoover', 'wt-lead'],
  };
  // La tabla de arriba es común a todo el club; lo que el oído echó de UN género no vuelve por ella. Synthwave: «la
  // trompeta sobra» (09-11), y la auditoría de caras del 12-16 la oyó de lead en neon-noir y pursuit-theme por aquí.
  const VOCES_FUERA_DEL_GENERO = { synthwave: ['fm-brass-80s'] };
  function aplicarSolistaDeLaVuelta(genre, estado) {
    const receta = estado && estado.autoComposerSongRecipe;
    // `solistaFijo` (12-06, breakbeat:oldskool): la cara cuyo solista ES su firma (el hoover del rave del 92) no rota.
    if (!receta || receta.vozCruzada || receta.solistaFijo === true) return;
    // ELECTRÓNICA: EL LEAD ES INTERCAMBIABLE (11-02, «varía leads y pluck, tenemos cientos de sonidos»). Rota cada canción: con la cara
    // fijada, por vueltas sonaba el mismo timbre diez canciones. En banda, folk, acid, goa, psy y minimal la voz es la identidad.
    const electronica = GENEROS_DE_LEAD_INTERCAMBIABLE.test(String(genre || ''));
    const declaradas = Array.isArray(receta.leadsAfines) ? receta.leadsAfines.filter((voz) => typeof voz === 'string' && voz) : [];
    const fueraDelGenero = VOCES_FUERA_DEL_GENERO[String(genre || '')] || [];
    const afines = (electronica && declaradas.length < 3 ? [...declaradas, ...(VOCES_AFINES_DE_CLUB[receta.lead] || [])] : declaradas)
      .filter((voz) => !fueraDelGenero.includes(voz));
    if (!afines.length || !receta.lead) return;
    const pool = poolDeCarasDelGeneroVivo(genre, estado) || RECIPE_FAMILIES[GENRE_RECIPE_FAMILY[genre]] || [];
    if (pool.length < 2) return;
    const voces = [receta.lead, ...afines.filter((voz) => voz !== receta.lead)];
    const vuelta = Math.floor(Math.abs(Number(estado.autoComposerSongCounter) || 0) / (electronica ? 1 : pool.length));
    // CADA CARA EMPIEZA SU LISTA EN UN SITIO PROPIO (2026-11-06, el usuario: «las frases del lead de trance se parecen
    // mucho entre canciones»). La canción n tomaba la voz n de su lista, y en trance las listas de vocal, campana y anthem
    // tienen el pluck justo donde caen las canciones 1, 2 y 3: tres plucks seguidos con cuatro voces por cara. Un
    // desplazamiento por nombre de cara (determinista) separa las caras sin tocar la rotación dentro de cada una. Solo en la
    // electrónica: en banda y folk la primera vuelta de una cara suena con SU lead (la regla de arriba).
    const desplazamientoDeLaCara = electronica ? Array.from(String(receta.name || '')).reduce((suma, letra) => suma + letra.charCodeAt(0), 0) : 0;
    const voz = voces[(vuelta + desplazamientoDeLaCara) % voces.length];
    if (voz === receta.lead) return;
    receta.leadDeLaCara = receta.lead;
    receta.lead = voz;
    receta.solistaDeLaVuelta = voz; // traza para quienSono/evals
    if (typeof window.preloadInstrumentBanks === 'function') {
      try { window.preloadInstrumentBanks([voz]).catch(() => {}); } catch (e) { window.RedDeFallos?.avisar(e, 'precalentar el solista de la vuelta'); }
    }
  }

  // Donde las caras apenas declaran bajo (techno, hard techno), la lista va aquí; en el resto sale de las hermanas.
  const BAJOS_DEL_GENERO = { techno: ['sub', 'reese', 'infernalbass'], hardtechno: ['infernalbass', 'sub', 'reese'] };
  const GENEROS_CON_BAJO_DE_LA_FAMILIA = new Set(['dubstep', 'drumandbass', 'jungle']);

  // EL BAJO DE LA VUELTA (2026-10-31): lo mismo para el grave. El timbre del bajo lo fijaba la cara, y una cara
  // que volvía sonaba igual de abajo aunque cambiasen solista y chapa. Cada vuelta de la bolsa trae el siguiente de
  // `bajosAfines`. Determinista por (género, nº). En machine-techno no va reese: ya lo toca bass_mid, y dos pistas
  // iguales se anulan (timbres en unísono).
  function aplicarBajoDeLaVuelta(genre, estado) {
    const receta = estado && estado.autoComposerSongRecipe;
    if (!receta) return;
    const pool = poolDeCarasDelGeneroVivo(genre, estado) || RECIPE_FAMILIES[GENRE_RECIPE_FAMILY[genre]] || [];
    if (pool.length < 2) return;
    // Donde el grave es de sinte, los bajos de las otras caras del género: ya son de su mundo. Trance, goa y psy se
    // quedan fuera: su bajo es el tema del género, no un color. Sin el que ya toca bass_mid: dos pistas iguales se anulan.
    const afines = Array.isArray(receta.bajosAfines) ? receta.bajosAfines
      : (BAJOS_DEL_GENERO[genre] || (GENEROS_CON_BAJO_DE_LA_FAMILIA.has(genre) ? pool.map((cara) => cara.bassBank) : []));
    const { bass_mid: bajoMedio, reese: pistaReese } = receta.bancos || {};
    const bajos = [...new Set([receta.bassBank, ...afines])].filter((banco) => banco && banco !== bajoMedio && banco !== pistaReese);
    if (bajos.length < 2) return;
    const vuelta = Math.floor(Math.abs(Number(estado.autoComposerSongCounter) || 0) / pool.length);
    if (receta.bassBank || vuelta % bajos.length) receta.bassBank = bajos[vuelta % bajos.length];   // la 1.ª vuelta, el bajo de siempre
  }

  function aplicarVueltaDeLaCara(genre, estado) {
    const receta = estado && estado.autoComposerSongRecipe;
    // …y la armonía: una sola progresión es la misma cadencia en todas (saltos de 3: no va pareja con la batería).
    if (receta && Array.isArray(receta.progresiones)) receta.progression = receta.progresiones[Math.abs((Number(estado.autoComposerSongCounter) || 0) * 3) % receta.progresiones.length];
    aplicarSolistaDeLaVuelta(genre, estado);
    aplicarBajoDeLaVuelta(genre, estado);
    window.BajistaDeLaCancion?.elegirVoz?.(genre, estado);   // y, de vez en cuando, otro bajo (bajista-de-la-cancion.js)
  }

  // EL BAJO DE LA CARA (extraído 2026-10-05 del final del reroll): los géneros de banda salen por su
  // rama con `return` antes de llegar aquí, así que su bassBank no se asignaba ni se PRECARGABA por
  // canción — sonaba solo si ya estaba en caché (getGenreTrackInstrument + BASS_GENRE_BANK_WINS).
  // Ahora lo llaman los dos caminos.
  function asignarBajoDeLaCara(songRecipe, changed) {
    if (songRecipe && typeof songRecipe.bassBank === 'string' && songRecipe.bassBank) {
      const bassBankCached = typeof isBankCached === 'function' && isBankCached(songRecipe.bassBank);
      const currentBassInstrument = String(state.channels?.bass?.instrument || '').toLowerCase();
      if (bassBankCached && currentBassInstrument !== songRecipe.bassBank
          && typeof window.assignInstrumentToTrack === 'function') {
        window.assignInstrumentToTrack('bass', songRecipe.bassBank, { batch: true });
        changed.bass = songRecipe.bassBank;
      } else if (!bassBankCached && typeof window.preloadInstrumentBanks === 'function') {
        // PEGADO cazado en vivo por BassAudit (07-18 "canal≠bass-electric ... canal:
        // upright-bass"): si el banco de la receta no está cacheado EN el límite de
        // canción, el canal se quedaba con el banco anterior TODA la canción (el guard
        // anti-corte solo miraba una vez). Ahora: precargar y re-asignar al llegar,
        // si la receta sigue siendo la misma (sin carga bloqueante, sin corte).
        // FALLBACK LIMPIO (oído "el bajo palero asesino aparece al cambiar a según qué géneros / en
        // radio, cuando falla el contrabajo"): conservar el banco ANTERIOR colaba un bajo de OTRO
        // género (bass-electric percusivo) hasta que cargaba el bueno — o PARA SIEMPRE si la carga
        // fallaba. Ahora, mientras carga el acústico de la receta, se cae a un SUB synth NEUTRO
        // (siempre disponible, sin muestra que falle) → nunca el bajo equivocado de otro género. La
        // reasignación async de abajo lo sube al banco real al cargar.
        if ((typeof window.assignInstrumentToTrack === 'function')
            && currentBassInstrument && currentBassInstrument !== 'sub'
            && currentBassInstrument !== String(songRecipe.bassBank).toLowerCase()) {
          window.assignInstrumentToTrack('bass', 'sub', { batch: true });
          changed.bass = 'sub (fallback limpio mientras carga ' + songRecipe.bassBank + ')';
        }
        const recetaBassEnCurso = String(songRecipe.name || '');
        try {
          const precargaBass = window.preloadInstrumentBanks([songRecipe.bassBank]);
          if (precargaBass && typeof precargaBass.then === 'function') {
            precargaBass.then(() => {
              const st2 = window.state || {};
              if (String((st2.autoComposerSongRecipe || {}).name || '') !== recetaBassEnCurso) return;
              if (typeof isBankCached === 'function' && !isBankCached(songRecipe.bassBank)) return;
              const bancoActual = String(st2.channels?.bass?.instrument || '').toLowerCase();
              if (bancoActual !== songRecipe.bassBank && typeof window.assignInstrumentToTrack === 'function') {
                window.assignInstrumentToTrack('bass', songRecipe.bassBank, { batch: true });
              }
            }).catch(() => { /* noop */ });
          }
        } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      }
    }

  }

  // EL GROOVE DE LA CARA EN ESTA CANCIÓN (2026-10-30, auditoría de caras: la misma batería canción tras canción). Se escribe
  // en la copia de la canción, así que todos los lectores de `drumVariant` (semilla del clip, charles, vocabulario) ven un nombre.
  // Una LISTA (hardcore, dark) son los grooves de la cara: cada canción toca uno, ROTANDO por número de canción desde un
  // desfase propio de la cara, y dos canciones seguidas nunca repiten (con un dado por canción, la marcha sacó el mismo
  // groove en sus tres canciones medidas). Determinista por (género, cara, nº): el enlace ?n= suena igual.
  // Un nombre con hermanas (`hermanaDe`, disco) toca una de la familia en cada canción, a su manera.
  function grooveDeLaCaraEnEstaCancion(genre, songRecipe, contadorDeCanciones) {
    if (!songRecipe) return;
    if (Array.isArray(songRecipe.drumVariant) && songRecipe.drumVariant.length && window.Semillas) {
      const cancion = Math.abs(Math.round(Number(contadorDeCanciones) || 0));
      const desfase = window.Semillas.indiceEstable(`${genre}|${songRecipe.name}|groove`, songRecipe.drumVariant.length);
      songRecipe.drumVariant = songRecipe.drumVariant[(desfase + cancion) % songRecipe.drumVariant.length];
    }
    if (songRecipe.drumVariant && typeof window.pickAutoComposerSongDrumVariant?.deLaCara === 'function') {
      songRecipe.drumVariant = window.pickAutoComposerSongDrumVariant.deLaCara(genre, songRecipe, contadorDeCanciones) || songRecipe.drumVariant;
    }
  }

  function rerollAutoComposerSongVariation(genreKey, options = {}) {
    const state = window.state || {};
    let genre = String(genreKey || state.autoComposerGenre || 'mixed').toLowerCase();
    // FUSIÓN (director-de-fusion.js): la canción nace aquí en TODOS los carriles (frontera, cinturón del
    // lock, selector, sondas), y antes que el aplicador, que el orquestador de transiciones difiere. El
    // alma del cruce entra ahora para que escala, progresión y voz se sorteen ya con ella.
    if (window.DirectorDeFusion) {
      genre = window.DirectorDeFusion.resolverGenero(genre, 'reroll');
      window.DirectorDeFusion.alAplicarGenero(genre);
    }
    // En un CAMBIO DE GÉNERO, transition-to-new-genre pasa la tónica saliente para
    // que la entrante encaje armónicamente (mezcla estilo DJ). En el reroll del
    // MISMO género NO se pasa → se mantiene la variedad de tonalidad de siempre.
    const matchKeyToRoot = Number.isFinite(options.matchKeyToRoot) ? options.matchKeyToRoot : null;

    if (!state.autoComposerSongVariationHistory || typeof state.autoComposerSongVariationHistory !== 'object') {
      state.autoComposerSongVariationHistory = {};
    }
    const history = state.autoComposerSongVariationHistory;
    history.scale = Array.isArray(history.scale) ? history.scale : [];
    history.root = Array.isArray(history.root) ? history.root : [];
    history.lead = Array.isArray(history.lead) ? history.lead : [];

    // SEMILLA DE LA CANCIÓN (plan de sesiones S1): todo lo que se sortea de aquí en adelante (emoción,
    // receta, escala, variación de batería) sale de hash(semilla de sesión, género, nº). Antes de la emoción,
    // que es lo primero que tira dados. Con el contador aún sin restaurar (0) no se siembra: lo hará el compás.
    if (window.SemillaDeSesion && (state.autoComposerSongCounter | 0) > 0) window.SemillaDeSesion.alEmpezarCancion(genre, state.autoComposerSongCounter);
    // La canción que acaba enseña algo del gusto del oyente: saltada pronto, «no»; entera, «sí» (gusto-del-oyente.js).
    if (window.GustoDelOyente) { try { window.GustoDelOyente.alEmpezarCancion(); } catch (error) { window.RedDeFallos?.avisar(error, 'reroll: gusto del oyente'); } }

    // EMOCIÓN DE LA CANCIÓN: ruletea una emoción objetivo (sesgada por género) que
    // tiñe escala/tempo/dinámica/articulación. Va ANTES de elegir la escala para
    // poder sesgarla hacia el modo emocional.
    if (window.EmotionEngine && typeof window.EmotionEngine.rollSongEmotion === 'function') {
      window.EmotionEngine.rollSongEmotion(genre);
    }

    // Reset del trim del lazo de loudness al empezar canción nueva: el lazo por
    // medidor solo MULTIPLICA state.autoDjMeterTrim (sesgo a bajar, medición
    // post-limiter) y nunca lo recuperaba → derivaba al mínimo y arrastraba la
    // "mezcla floja" de un tema al siguiente. Reabrirlo en 1.0 por canción deja que
    // el lazo recalibre desde un punto neutro en cada tema.
    // …pero no de golpe: volver a 1 desde 0.6 era el "sube de trompicón" que el
    // usuario oía. Se reabre como mucho 1,4 dB (a 0.9) y el lazo sube el resto.
    // …Y TAMPOCO SE ARRASTRA LA SUBIDA (2026-10-05, usuario: «se va escuchando cada vez más denso y con menor
    // calidad»). El Math.max de arriba sube un trim bajo pero deja uno alto donde está: el lazo trepa a TRIM_MAX
    // (1,28, +2,1 dB) en las caras flojas y la canción siguiente empieza ahí, contra el limitador — menos cresta,
    // más densa. Al empezar canción el trim queda entre 0,9 y 1. Knob: TRIM_NO_ARRASTRA_SUBIDA = false.
    state.autoDjMeterTrim = window.TRIM_NO_ARRASTRA_SUBIDA === false
      ? Math.max(Number(state.autoDjMeterTrim) || 1, 0.9)
      : Math.min(1, Math.max(Number(state.autoDjMeterTrim) || 1, 0.9));
    // Mismo motivo para el trim de la guardia anti-saturación (saturation-guard.js):
    // canción nueva = material nuevo, recalibrar desde neutro.
    state.autoDjSaturationTrim = 1;

    // RECETA DE FUSIÓN POR CANCIÓN (modo combinar): los rerolls de esta función
    // solo renuevan el género PRIMARIO — las capas que la fusión banda×electrónico
    // añade del secundario (sub/beat/pump) eran idénticas canción tras canción =
    // monotonía. Cada canción sortea un CARÁCTER de fusión (pesos por rol que
    // consume getFusionLayerAllowance) y un jitter de blend: variedad audible del
    // lado secundario a coste CERO (no recarga nada — apto móvil).
    // Opt-out A/B: window.FUSION_SONG_RECIPE = false.
    rerollFusionSongRecipe(state);

    // Canción nueva = TEMA nuevo: limpiar el tema recurrente de estribillo Y el de verso
    // (los captura el escritor del lead en el primer chorus/verse de cada canción y los
    // reinsertan los demás). Ambos deben resetearse o el motivo se filtraría a la canción
    // siguiente sobre otra escala/tónica.
    state.autoComposerSongTheme = null;
    state.autoComposerVerseTheme = null;
    // Onsets del lead para el diálogo lead↔rítmica: si no se limpian, la rítmica de la
    // canción nueva deja huecos según el lead de la anterior hasta que entra un lead nuevo.
    state.autoComposerLeadOnsets = null;
    state.autoComposerLeadOnsetsPorCompas = null;   // el detalle por compás caduca con el plano
    state.autoComposerLeadTesitura = null;          // la tesitura, igual: no dialogar contra un lead que ya no existe

    // Olvidar también la "célula A" (motivo recurrente) del generador pentatónico: vive en
    // el ámbito del módulo, no en state, así que un reroll dentro del MISMO género no la
    // resetearía solo → el tema se filtraría a la canción nueva sobre otra escala/tónica.
    if (window.PentatonicMelodyGenerator
        && typeof window.PentatonicMelodyGenerator.resetSongTheme === "function") {
      window.PentatonicMelodyGenerator.resetSongTheme();
    }
    // Igual para el HOOK de pop (no se reseteaba → se arrastraba unos compases a la canción
    // nueva; ver auditoría). Simétrico al pentatónico de arriba.
    if (window.PopMelodyGenerator
        && typeof window.PopMelodyGenerator.resetSongTheme === "function") {
      window.PopMelodyGenerator.resetSongTheme();
    }
    // Y para los motivos de ELECTRONIC (motivo+rol pregunta/respuesta) y ORCHESTRAL (por voz):
    // solo se renovaban al cambiar de GÉNERO → entre canciones del mismo género el tema viejo
    // continuaba en la nueva ("las canciones se parecen").
    if (window.ElectronicMelodyGenerator
        && typeof window.ElectronicMelodyGenerator.resetSongTheme === "function") {
      window.ElectronicMelodyGenerator.resetSongTheme();
    }
    if (window.OrchestralMelodyGenerator
        && typeof window.OrchestralMelodyGenerator.resetSongTheme === "function") {
      window.OrchestralMelodyGenerator.resetSongTheme();
    }
    // Y MAQAM (oído 07-19): era el único sin reset — el motivo de la canción anterior
    // se arrastraba al maqam nuevo (identidad de subgénero borrosa unos compases).
    if (window.MaqamMelodyGenerator
        && typeof window.MaqamMelodyGenerator.resetSongTheme === "function") {
      window.MaqamMelodyGenerator.resetSongTheme();
    }
    // PALIMPSESTO: aquí el reset NO borra el tema — replantea el ciclo del corpus
    // (decadencia de lo no citado, citas nuevas, la corrección de la canción). Es el
    // momento en que el género "pasa página" de su biblioteca.
    if (window.PalimpsestoCorpus
        && typeof window.PalimpsestoCorpus.resetSongTheme === "function") {
      window.PalimpsestoCorpus.resetSongTheme();
    }
    // Y LOS OTROS DOS GEMELOS IDIOMÁTICOS (arrastre 07-19, resto de géneros): jazz y
    // flamenco tenían el mismo reloj de frase + memoria de grado/índice persistentes
    // que Maqam — el tema nuevo nacía a mitad de la frase de la canción anterior.
    if (window.JazzMelodyGenerator
        && typeof window.JazzMelodyGenerator.resetSongTheme === "function") {
      window.JazzMelodyGenerator.resetSongTheme();
    }
    if (window.FlamencoFalsetaGenerator
        && typeof window.FlamencoFalsetaGenerator.resetSongTheme === "function") {
      window.FlamencoFalsetaGenerator.resetSongTheme();
    }

    // CANCIÓN NUEVA = MOTIVOS NUEVOS (auditoría 2026-07-02 "las canciones se parecen"):
    // los stores de motivos de sección (counterline/hook/lead-theme, claves
    // genre:family:slot SIN contador de canción), el hook activo y los contadores de
    // repetición solo se limpiaban al cambiar de género o reiniciar sesión → el motivo
    // "primario" de la PRIMERA canción se recuperaba verbatim en todas las siguientes
    // ("siempre la misma melodía con el paso del tiempo"). Mismo cleanup que
    // set-enabled/autodj-session-reset, ahora también en la frontera de canción.
    {
      // El TEMA de canción muere con la canción (motor de tema, F1+).
      if (typeof window.resetSongTheme === "function") window.resetSongTheme();
      state.autoComposerDesplazamientoDeCancion = 0;   // el empuje del drop muere con la canción
      // SUITE (frente 5, 2026-09-08): cuenta el movimiento y recoge el tema del anterior.
      if (window.Suite && typeof window.Suite.avanzar === "function") {
        try { window.Suite.avanzar(state, genre); } catch (e) { window.RedDeFallos?.avisar(e, 'Suite.avanzar'); }
      }
      // SILUETA NUEVA POR CANCIÓN (2026-09-08): la forma automática del género alterna por contador.
      if (typeof window.aplicarFormaAutomaticaDeCancion === "function") {
        try { window.aplicarFormaAutomaticaDeCancion(genre, state); } catch (e) { window.RedDeFallos?.avisar(e, 'aplicarFormaAutomaticaDeCancion'); }
      }
      // LOS CLIPS DE LA CANCIÓN ANTERIOR NO CRUZAN LA FRONTERA (2026-09-07 noche, informes del
      // usuario en trance y synthwave: en la INTRO de la canción nueva sonaban arp, pad e
      // instrumento compuestos "@chorus/@drop" de la anterior — la intro era la fase más llena
      // y el groove quedaba vacío). El barrido de refresco solo RELLENA clips vacíos, nunca
      // reescribe uno con notas, así que lo escrito por adelantado para la canción vieja
      // seguía sonando. El vaciado que ya existía para el cambio de GÉNERO vale igual aquí:
      // se vacían los clips que no están bajo el playhead y el barrido los reescribe con la
      // sección, el veto y la receta de la canción nueva.
      // OPT-IN desde 2026-09-08 (dejaba las primeras vueltas de cada canción delgadas): FLUSH_CLIPS_EN_FRONTERA=true lo activa.
      // LA SEMILLA DE NOTAS VUELVE A SU BASE EN CADA CANCIÓN (2026-10-05, «cada vez más denso»). state.clipNotes
      // solo se reconstruye al cambiar de instrumento; entre medias la contramelodía rellena huecos frase a frase,
      // el gancho y el tema funden con Math.max (duración y fuerza solo suben) y evolveClipNotes deriva al alza.
      // Lo que la copia genérica (clip-notes-generico) convierte en notas iba engordando canción tras canción. Se
      // restaura la base guardada al construirla (apply-instrument-layer). Knob: SEMILLA_SE_RENUEVA = false.
      if (window.SEMILLA_SE_RENUEVA !== false && Array.isArray(state.__clipNotesBase) && state.__clipNotesBase.length) {
        try { state.clipNotes = JSON.parse(JSON.stringify(state.__clipNotesBase)); } catch (e) { window.RedDeFallos?.avisar(e, 'renovar la semilla de notas'); }
      }
      state.autoComposerMotifMemory = {};
      state.autoComposerMotifArchive = {};
      state.autoComposerHookRepeatMemory = {};
      state.autoComposerLeadThemeRepeatMemory = {};
      state.autoComposerHookNotes = [];
      state.autoComposerHookBarsLeft = 0;
      state.autoComposerThemeRecallLastUsed = "";
      // Géneros de banda: riffs memorizados, progresión y mutaciones también son "de la
      // canción", pero solo se reseteaban al CAMBIAR de género → el riff de la sesión se
      // reciclaba entre canciones. resetBandState además re-ancla la estructura (sección
      // 0, songStartBar=ahora), que es justo lo que toca en la frontera de canción.
      if (typeof window.resetBandState === "function"
          && typeof window.isBandGenre === "function" && window.isBandGenre(genre)) {
        window.resetBandState();
      }
    }

    // ARREGLO SORTEADO: cada canción elige una "capa que descansa" (se atenúa en el
    // cuerpo del tema y solo entra en el drop) — dos canciones del mismo género tienen
    // FORMA distinta. ~40% de canciones sin capa que descansa (forma clásica).
    // LA VOZ DE MOTIVO DEL GÉNERO NO DESCANSA (2026-09-07 noche, snapshot de house deep: el
    // stab mudo del compás 22 al 52 porque le tocó ser la capa que descansa — en house el stab
    // ES la firma; una canción de seis sin él suena a otro género). Se sortea entre las demás.
    const vozDeMotivo = String(((window.VOZ_DE_MOTIVO_POR_GENERO || {})[String(genre || '').toLowerCase()]) || '').toLowerCase();
    const capasDescansables = ["pad", "arp", "chords", "synth_stab", null, null].filter((c) => c !== vozDeMotivo);
    state.autoComposerSongRestLayer = capasDescansables[Math.floor(dadoDeIdentidad(genre, state.autoComposerSongCounter, 'capa-que-descansa')() * capasDescansables.length)];

    // GROOVE DE CANCIÓN: molde de hihat distinto por canción para que "la base" no
    // suene idéntica entre canciones del mismo género (la melodía/escala/lead ya varían,
    // pero la batería era el MISMO molde fijo del género). Lo aplican run-bar
    // (electrónicos) y band-composer (banda) vía window.applySongGrooveVariation.
    // NUNCA toca kick/snare (principio del motor). Determinista por (género, contador de
    // canción). VERJA por idioma: géneros cuyo hihat ES seña de identidad (skank de
    // reggae/ska, ride swing de jazz/blues, clave latina) NO se varían (hatRotate=0).
    // El contador de canción AVANZA SIEMPRE (era el único ++ de toda la app y estaba
    // ESCONDIDO tras el gate de StrudelPatterns → si el módulo no cargaba, el contador
    // no subía nunca = "siempre la misma melodía base"). Debe avanzar en cada reroll.
    // ...Y ARRANCA DONDE LO DEJÓ LA SESIÓN ANTERIOR (2026-07-30, oído: "parece que cuando
    // pongo un género siempre empieza por la misma canción"). El contador nunca se
    // reiniciaba a media sesión —bien— pero al ABRIR la app valía 0, y de él cuelgan como
    // índice de rotación las recetas, la variante de batería, los sabores del bodhrán
    // celta, el strum, el drone, las caras de sueño/órbita y siete sitios más: con 0, TODAS
    // devuelven su primer elemento. O sea que la canción con la que estrenabas cualquier
    // género era siempre la misma posición de todas las ruedas a la vez, y por eso se
    // reconocía. Persistiéndolo, la rotación CONTINÚA entre sesiones y conserva su gracia
    // (nunca dos seguidas iguales), que es lo que se perdería sorteando el arranque al azar.
    // Las sondas headless arrancan con localStorage vacío → contador 0 → medición
    // reproducible, sin tocar.
    restaurarContadorDeCancion(state);
    // Con un enlace de canción (?n=) recién abierto, los sorteos de arranque dan SU número (EnlaceDeCancion).
    const numeroDelEnlace = window.EnlaceDeCancion && typeof window.EnlaceDeCancion.numeroParaElSorteo === 'function'
      ? window.EnlaceDeCancion.numeroParaElSorteo() : null;
    state.autoComposerSongCounter = numeroDelEnlace || ((state.autoComposerSongCounter | 0) + 1);
    guardarContadorDeCancion(state.autoComposerSongCounter);
    // VARIANTE DE BATERÍA POR CANCIÓN: elige el esqueleto rítmico de ESTE tema del pool
    // base+variantes del género (GENRE_PATTERN_VARIATIONS, revivida: estaba muerta) y lo
    // aplica ya al secuenciador. Complementa al groove de hihat de abajo: esto cambia
    // kick/snare entre canciones con variantes CURADAS por género (la seña se conserva);
    // los géneros sin variantes en la tabla o de banda no cambian nada. Ver
    // song-drum-variant.js. Opt-out A/B: window.SONG_DRUM_VARIANT = false.
    if (typeof window.pickAutoComposerSongDrumVariant === "function") {
      window.pickAutoComposerSongDrumVariant(genre, state.autoComposerSongCounter);
      if (typeof window.applyAutoComposerSongDrumVariantNow === "function") {
        window.applyAutoComposerSongDrumVariantNow(genre);
      }
    }
    // ACOMPAÑAMIENTO POR CANCIÓN: sortea el timbre del colchón (pad/chords/arp) del
    // pool curado del género (accomp-reroll.js; solo presets synth, nunca bancos
    // reales). getGenreTrackInstrument lo consume con verja de género, igual que el
    // lead. Opt-out A/B: window.AUTODJ_ACCOMP_REROLL = false.
    if (typeof window.pickAutoComposerSessionAccomp === "function") {
      window.pickAutoComposerSessionAccomp(genre, state.autoComposerSongCounter);
    }
    if (window.StrudelPatterns) {
      const grooveRng = window.StrudelPatterns.mulberry32(
        window.StrudelPatterns.hashSeed(genre, state.autoComposerSongCounter, "groove"));
      // El substring es deliberado para familias (bossa→bossanova, afrobeat→afrobeats),
      // pero dubstep/reggaeton NO tienen hihat idiomático y NO deben congelarse:
      // 'dub' casaba 'dubstep' y 'reggae' casaba 'reggaeton'. Se excluyen explícitamente.
      // TODA LA BANDA (2026-09-24, oído: «en country la batería va a otro ritmo»). La verja solo
      // cubría los géneros de charles "exótico", y el resto de la banda se rotaba: el train beat de
      // country (charles en negras) girado 2 pasos quedaba en el CONTRATIEMPO —la firma de la
      // disco—, grabado con el arnés compás a compás; y un giro impar deja el charles en las
      // semicorcheas "e", que no es el idioma de ningún baterista. Una banda no rota el charles:
      // su variedad entre canciones ya la dan las variantes curadas (BAND_DRUM_VARIANTS: tren,
      // balada, the-one, sincopado…). Knob: CHARLES_DE_BANDA_ROTA = true vuelve a lo de antes.
      const esDeBanda = window.CHARLES_DE_BANDA_ROTA !== true
        && typeof window.getGenreFamily === "function" && window.getGenreFamily(genre) === "band";
      const idiomaticHat = esDeBanda || (/reggae|ska|dub|jazz|blues|bossa|swing|latin|salsa|afrobeat/.test(genre)
        && !/dubstep|reggaeton/.test(genre));
      const styleRoll = grooveRng();
      state.autoComposerSongGroove = idiomaticHat
        ? { genre, hatStyle: "rotate", hatRotate: 0, hatDensityDelta: 0 }
        : {
            genre,
            // ~45% euclídeo (textura nueva), resto rota el molde de arranque.
            hatStyle: styleRoll < 0.45 ? "euclid" : "rotate",
            hatRotate: Math.floor(grooveRng() * 8),          // 0..7 steps
            hatDensityDelta: Math.floor(grooveRng() * 5) - 2, // -2..+2 golpes
          };
    }

    const changed = {};

    // 00) SUB-ESTILO de la canción: receta coherente (BPM/energía/progresión/feel)
    // del género. Va ANTES de la rama de banda para que ambas rutas la tengan.
    const songRecipe = pickSongRecipe(genre, history, state);
    aplicarSiluetaDeLaCara(songRecipe, genre, state);
    aplicarVueltaDeLaCara(genre, state);
    if (songRecipe) changed.recipe = songRecipe.name;
    // EL KIT SIGUE A LA CARA EN CADA CANCIÓN (2026-10-05, usuario: "en techno todas las canciones
    // son iguales, aunque cambie la cara"). KIT_POR_RECETA solo se aplicaba al CAMBIAR DE GÉNERO
    // (applyAutoComposerGenreImmediate), así que la batería de la primera canción se quedaba toda la
    // sesión: medido con sonda en house, deep/classic/soulful/peak sonaban con el kit de progressive.
    // La batería es la capa más audible de un género de club; sin esto, el kit por cara era decorado.
    // Va ANTES de la variante de hardtechno, que retoca el bombo encima del kit. Sin transición suave:
    // la suave cambia cada pieza con un 40 % al azar y dejaría la mitad del kit de la cara anterior.
    if (typeof window.applyGenreDrumPresets === "function") {   // (knob inlinado el 2026-10-17)
      try { window.applyGenreDrumPresets(genre, false); } catch (e) { window.RedDeFallos?.avisar(e, 'kit de la cara'); }
    }
    // LA CARA MANDA LA BATERÍA (fusión, 2026-09-02): la variante se sortea ANTES de la receta (bolsa sin reemplazo), así
    // que una cara de hard techno podía caer sobre un break funk. Si la cara declara `drumVariant` y existe en su tabla, se impone.
    grooveDeLaCaraEnEstaCancion(genre, songRecipe, state.autoComposerSongCounter);
    if ((songRecipe && songRecipe.drumVariant)
        && typeof window.applyAutoComposerSongDrumVariantNow === "function") {
      // También las variantes de BANDA (2026-09-07, country): su batería la escribe band-composer y
      // sus variantes viven en BAND_DRUM_VARIANTS, que getVariantTable ya fusiona.
      const tabla = Object.assign({}, (window.BAND_DRUM_VARIANTS || {})[genre] || {}, (window.GENRE_PATTERN_VARIATIONS || {})[genre] || {});
      if (tabla[songRecipe.drumVariant]) {
        state.autoComposerSongDrumVariant = songRecipe.drumVariant;
        state.autoComposerSongDrumVariantGenre = genre;
        try { window.applyAutoComposerSongDrumVariantNow(genre); } catch (_e) { window.RedDeFallos?.avisar(_e, 'applyAutoComposerSongDrumVariantNow'); }
        changed.drumVariant = songRecipe.drumVariant;
      }
    }
    // …O ACOTA EL SORTEO (10-30, cartas de techno): melodica pide el bombo a negras exacto y le tocaba `rolling` (el golpe
    // del paso 15); industrial-push pide caja en 2 y 4 y le tocaba `rolling` (caja solo en el 4). Con `drumVariant` la
    // cara se quedaría con un solo esqueleto; con `variantesDeBateria` cada canción elige otro de los que caben en su carta.
    else if (songRecipe && Array.isArray(songRecipe.variantesDeBateria) && songRecipe.variantesDeBateria.length
        && typeof window.applyAutoComposerSongDrumVariantNow === "function") {
      const tablaAcotada = (window.GENRE_PATTERN_VARIATIONS || {})[genre] || {};
      const permitidas = songRecipe.variantesDeBateria.filter((nombre) => tablaAcotada[nombre]);
      if (permitidas.length) {
        // ROTACIÓN, NO SORTEO (12-17, auditoría de caras de club): el sorteo independiente por canción daba a microhouse el
        // mismo esqueleto cuatro canciones seguidas de seis. La cara empieza su lista en un sitio propio y cada canción
        // toma la siguiente: dos canciones seguidas nunca comparten esqueleto.
        const contadorDeCancion = Math.abs(Number(state.autoComposerSongCounter) || 0);
        const salidaDeLaCara = window.Semillas ? window.Semillas.indiceEstable(`${genre}|${songRecipe.name}|bateria`, permitidas.length) : 0;
        const indice = (salidaDeLaCara + contadorDeCancion) % permitidas.length;
        state.autoComposerSongDrumVariant = permitidas[indice];
        state.autoComposerSongDrumVariantGenre = genre;
        try { window.applyAutoComposerSongDrumVariantNow(genre); } catch (_e) { window.RedDeFallos?.avisar(_e, 'variantesDeBateria'); }
        changed.drumVariant = permitidas[indice];
      }
    }

    // 00-bis) VARIANTE DE HARD TECHNO (FASE 2): por sub-estilo, una por
    // canción. Se fusiona en la receta activa (BPM/energía/densidad) y aplica rumble
    // en caliente + kick + texturas. Detrás de window.HARDTECHNO_VARIANTS (default on).
    const hardtechnoVariant = pickHardtechnoVariant(genre, history, state, songRecipe);
    if (hardtechnoVariant) changed.hardtechnoVariant = hardtechnoVariant.name;
    // LA CANCIÓN ARRANCA EN EL TEMPO DE SU VARIANTE (2026-11-10, espía del ciclo de tempo en hardtechno). La variante
    // «manda sobre la receta base» y le cambia la franja `bpm`, pero el tempo de la canción ya se había fijado con la
    // franja de la cara, antes. Dos autoridades: la canción empezaba a 162 (la cara) y el ciclo de tempo tiraba hacia
    // 146 (la variante) a 1 BPM cada ocho compases — 153 en el compás 100, sin llegar nunca: un tema de club que
    // pierde tempo de principio a fin. Con la franja ya cambiada, el tempo se fija otra vez.
    if (hardtechnoVariant && Array.isArray(hardtechnoVariant.bpm) && songRecipe) aplicarTempoDeLaReceta(genre, songRecipe, state);

    const songSpace = applySongSpaceVariation(genre, songRecipe, state);
    if (songSpace) changed.space = songSpace;

    // Géneros de banda (rock/punk/metal/reggae/...): NO rerollear escala ni
    // instrumento lead — tienen identidad propia (guitarra eléctrica, riffs por
    // escala) gobernada por band-composer + GENRE_INSTRUMENT_IDENTITY. Rotarles
    // el lead metía rhodes/nylon en vez de guitarra ("no suena a rock"). Solo
    // varían de tónica (transpone el riff a otra tonalidad, que es seguro).
    const bandGenres = window.AUTO_COMPOSER_REAL_BAND_GENRES;
    // Géneros en REAL_BAND_GENRES cuyo LEAD NO es guitarra (synth/teclado/viento, vía el
    // track 'lead'): deben ROTAR su timbre de solista por canción como el resto, no quedar
    // CONGELADOS por el gate de banda. Verificado en vivo: sin esto su lead nunca cambiaba
    // (hardcore→distorted, synthwave→fm-piano, funk→rhodes... siempre el mismo) = monotonía.
    // Los de GUITARRA (rock/punk/metal/blues/grunge/hardrock/funkrock/ska/reggae) SÍ quedan
    // fijos: su identidad ES la guitarra. salsa/latin/soul quedan fuera por ahora (su solista
    // va por track 'guitar_lead', aún no cubierto por getGenreTrackInstrument). Solo afecta al
    // reroll, NO al routing de composición (ese usa REAL_BAND_GENRES aparte).
    // jazz y pop añadidos (variedad 07-19): su identidad NO es la guitarra (jazz=
    // sax/trompeta/piano, pop=teclados/lo que pida el hook) y la rama de banda RETORNA
    // ANTES del bloque que honra recipe.lead y la paleta → su solista quedaba congelado
    // (eval: lead=1) y el "jazz/…: ahora se honra" de 07-13 era código MUERTO para ellos.
    // reggae/ska/blues siguen banda (su identidad sí es la guitarra); reggae gana
    // solista invitado más abajo.
    // country NO se añade aquí (2026-09-13, probado y REVERTIDO): sacarlo de este gate para
    // descongelar su solista lo saca de la rama de banda ENTERA (raíz de frase, solista invitado…),
    // y el efecto medido fue INESTABILIDAD — dos renders del mismo código daban Δ CLAP de 0,95 en
    // moderno/viejo, cuando el control base repetía dentro de 0,11. El timbre del solista de country
    // por cara se resuelve donde de verdad se elige el banco que suena: el gate `track === "lead" &&
    // genre === "country"` de genre-track-instrument-map.js, que lee `recipe.lead` directamente y no
    // depende de este sorteo.
    const NON_GUITAR_LEAD_BAND_GENRES = new Set(['hardcore', 'synthwave', 'drill', 'reggaeton', 'funk', 'afrobeats', 'salsa', 'latin', 'soul', 'jazz', 'pop']);
    const isBandGenre = bandGenres && typeof bandGenres.has === 'function'
      && bandGenres.has(genre) && !NON_GUITAR_LEAD_BAND_GENRES.has(genre);
    // EL AMPLI QUE PIDE LA CARA, también fuera de las bandas (2026-10-29). El tono de ampli por canción vive dentro
    // de la rama de géneros de banda; fusión no lo es, así que `ampFamily` de crossover-rage y raiz-tribal (metal) no se
    // leía nunca y la guitarra salía con el ampli neutro (ganancia 12, corte a 5,2 kHz: el muro oscuro, agudos −27).
    if (!isBandGenre && songRecipe && songRecipe.ampFamily
        && typeof window.pickGuitarToneForGenre === 'function' && typeof window.applyGuitarAmpTone === 'function') {
      const ampToneDeLaCara = window.pickGuitarToneForGenre(songRecipe.ampFamily);
      window.applyGuitarAmpTone(ampToneDeLaCara);
      changed.ampDrive = ampToneDeLaCara.drive;
    }
    if (isBandGenre) {
      const profileBand = (() => { try { return window.getAutoComposerGenreProfile ? window.getAutoComposerGenreProfile() : null; } catch (e) { return null; } })();
      const rootPoolBand = profileBand && Array.isArray(profileBand.roots) ? profileBand.roots : null;
      if (rootPoolBand && rootPoolBand.length > 1) {
        const nextRootBand = pickAvoiding(rootPoolBand, history.root, state.autoComposerPhraseRoot);
        if (Number.isFinite(nextRootBand) && nextRootBand !== state.autoComposerPhraseRoot) {
          state.autoComposerPhraseRoot = nextRootBand;
          pushHistory(history.root, nextRootBand);
          changed.root = nextRootBand;
        }
      }
      // SOLISTA INVITADO (~28% de canciones): la identidad de banda ES la guitarra y
      // por eso el lead queda fijo por defecto; pero un rock/blues real alterna
      // solistas de vez en cuando (órgano Hammond de rock setentero y psicodélico, piano de
      // blues, rhodes funky) SIN tocar la guitarra rítmica. Solo bancos REALES ya
      // CACHEADOS (el órgano es el pad de rock: siempre caliente) → cero carga en
      // vivo. Afinación de organ/piano verificada a oído 2026-07-02 (earOk).
      // Flags: window.BAND_GUEST_SOLOIST (default ON, ===false) /
      //        window.BAND_GUEST_SOLOIST_CHANCE (default 0.28).
      const GUEST_SOLOIST_POOLS = {
        rock: ['organ'], hardrock: ['organ'],
        blues: ['organ', 'piano-acoustic'], funkrock: ['rhodes'],
        // reggae (variedad 07-19): el skank-guitarra es identidad y queda fijo, pero el
        // SOLISTA invitado órgano (bubble/shuffle de rocksteady) o trompeta (horns
        // rocksteady) es idiomático — era el único eje de lead posible sin romper banda.
        reggae: ['organ', 'trumpet'],
      };
      const guestPool = GUEST_SOLOIST_POOLS[genre];
      let guestSoloBank = null;
      if (window.BAND_GUEST_SOLOIST !== false && Array.isArray(guestPool) && guestPool.length
          && window.StrudelPatterns && typeof isBankCached === 'function') {
        const guestRng = window.StrudelPatterns.mulberry32(
          window.StrudelPatterns.hashSeed(genre, state.autoComposerSongCounter, 'guest-soloist'));
        const guestChance = Number.isFinite(Number(window.BAND_GUEST_SOLOIST_CHANCE))
          ? Number(window.BAND_GUEST_SOLOIST_CHANCE) : 0.28;
        if (guestRng() < guestChance) {
          const guestCandidate = guestPool[Math.floor(guestRng() * guestPool.length) % guestPool.length];
          if (isBankCached(guestCandidate)) guestSoloBank = guestCandidate;
        }
      }
      if (guestSoloBank) {
        state.autoComposerSessionLeadBank = guestSoloBank;
        state.autoComposerSessionLeadPreset = null;
        state.autoComposerSessionLeadGenre = genre;
        changed.guestSoloist = guestSoloBank;
      } else {
        // Limpiar cualquier lead de sesión heredado para que NO se aplique a banda.
        state.autoComposerSessionLeadBank = null;
        state.autoComposerSessionLeadPreset = null;
        state.autoComposerSessionLeadGenre = null;
      }
      // Re-asignar el CANAL del solista: el instrumento ASIGNADO al canal pisa al mapa
      // de género en el trigger (track-step-trigger: assignedInstrument primero), así
      // que sin esto el invitado sería un no-op silencioso. Al entrar el invitado →
      // su banco; al salir → la guitarra de la tabla (restauración). batch:true evita
      // el invalidate/render global (1 vez por canción). La RÍTMICA no se toca.
      if (typeof window.assignInstrumentToTrack === 'function') {
        const guitarraDeTabla = (!guestSoloBank && typeof window.getGenreTrackInstrument === 'function')
          ? window.getGenreTrackInstrument(genre, 'guitar_lead')
          : null;
        const targetSoloBank = guestSoloBank || guitarraDeTabla;
        if (targetSoloBank && typeof isBankCached === 'function' && isBankCached(targetSoloBank)) {
          for (const soloTrack of ['guitar_lead', 'lead']) {
            const currentChannelBank = String((state.channels && state.channels[soloTrack]
              && state.channels[soloTrack].instrument) || '').toLowerCase();
            if (currentChannelBank && currentChannelBank !== targetSoloBank) {
              window.assignInstrumentToTrack(soloTrack, targetSoloBank, { batch: true });
              changed.soloChannel = `${soloTrack}→${targetSoloBank}`;
            }
          }
        } else if (targetSoloBank && typeof window.preloadInstrumentBanks === 'function') {
          // RETRY AL CACHEAR (arrastre 07-19, resto de géneros): mismo agujero de
          // una-sola-mirada que lead/bass. El caso real es la RESTAURACIÓN: el invitado
          // se va, pero si la guitarra de la tabla no está cacheada en este instante el
          // canal se quedaba con el piano/órgano invitado TODA la canción siguiente.
          // Clon del retry del bass: re-asignar al llegar, si el contexto sigue vigente.
          const generoSoloEnCurso = String(genre || '').toLowerCase();
          const invitadoSoloEnCurso = guestSoloBank || null;
          try {
            const precargaSolo = window.preloadInstrumentBanks([targetSoloBank]);
            if (precargaSolo && typeof precargaSolo.then === 'function') {
              precargaSolo.then(() => {
                const st2 = window.state || {};
                if (String(st2.autoComposerGenre || '').toLowerCase() !== generoSoloEnCurso) return;
                if ((st2.autoComposerSessionLeadBank || null) !== invitadoSoloEnCurso) return;
                if (typeof isBankCached === 'function' && !isBankCached(targetSoloBank)) return;
                if (typeof window.assignInstrumentToTrack !== 'function') return;
                for (const soloTrack2 of ['guitar_lead', 'lead']) {
                  const bancoActualSolo = String((st2.channels && st2.channels[soloTrack2]
                    && st2.channels[soloTrack2].instrument) || '').toLowerCase();
                  if (bancoActualSolo && bancoActualSolo !== targetSoloBank) {
                    window.assignInstrumentToTrack(soloTrack2, targetSoloBank, { batch: true });
                  }
                }
              }).catch(() => { /* noop */ });
            }
          } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        }
      }
      // Variedad de TONO de amplificador por canción: cada canción elige un perfil
      // de amp (drive + voicing del cab) dentro del rango idiomático del género.
      // Solo afecta cuando suena guitarra eléctrica (el cab/drive se gatean ahí).
      if (typeof window.pickGuitarToneForGenre === 'function' && typeof window.applyGuitarAmpTone === 'function') {
        // La receta puede pedir otra FAMILIA de amp (balada→blues, pesado→grunge):
        // el carácter del tono acompaña al sub-estilo, no solo al género.
        const ampToneFamily = (songRecipe && songRecipe.ampFamily) || genre;
        const ampTone = window.pickGuitarToneForGenre(ampToneFamily);
        window.applyGuitarAmpTone(ampTone);
        changed.ampDrive = ampTone.drive;
      }
      // VARIEDAD DE COLOR por canción (banda): además de la tónica, rotar la ESCALA/MODO del
      // género → cada canción suena distinta (jazz: dórico/mixolidio/mayor/blues; rock:
      // minor/blues/mixolydian...). Antes banda SOLO variaba tónica → "siempre la misma
      // canción". Rotar el MODO (misma tónica) no transpone los samples → no desafina.
      const melodyProfsBand = window.AUTO_COMPOSER_MELODY_PROFILES;
      // REPARTO DE PAPELES (2026-10-05): en mezcla de géneros la escala es del ALMA (ver
      // reparto-de-papeles.js). Sin reparto, el género de siempre.
      const generoDeLaEscalaBanda = (window.RepartoDePapeles && window.RepartoDePapeles.generoDe('escala')) || genre;
      const melodyProfBand = melodyProfsBand && (melodyProfsBand[generoDeLaEscalaBanda] || melodyProfsBand[genre] || melodyProfsBand.mixed);
      let scalePoolBand = melodyProfBand && Array.isArray(melodyProfBand.preferredScales)
        ? melodyProfBand.preferredScales : null;
      if (scalePoolBand && window.EmotionEngine && typeof window.EmotionEngine.biasScalePool === 'function') {
        scalePoolBand = window.EmotionEngine.biasScalePool(scalePoolBand);
      }
      // LA PROGRESIÓN DE BANDA MANDA SOBRE EL MODO (2026-09-08, decisión de autoridad): si la
      // tabla del género es de mayor (soul, gospel, pop) el pool se queda con las escalas de
      // mayor; si es de menor, con las de menor. Antes soul sorteaba Re menor pentatónica y
      // tocaba I-vi-IV-V de Re mayor encima (22 % fuera). Ver band-composer
      // modoDeLaProgresionDeBanda.
      if (scalePoolBand && typeof window.modoDeLaProgresionDeBanda === 'function') {
        const modoBanda = window.modoDeLaProgresionDeBanda(genre);
        if (modoBanda) {
          const MAYORES_B = /^(major|mixolydian|lydian|pentatonic|majorPentatonic|ionian)$/;
          const MENORES_B = /^(minor|aeolian|dorian|phrygian|harmonicMinor|melodicMinor|minorPentatonic|blues|hungarian|natural)$/;
          const re = modoBanda === 'mayor' ? MAYORES_B : MENORES_B;
          const filtrado = scalePoolBand.filter((e) => re.test(String(e)));
          scalePoolBand = filtrado.length ? filtrado : [modoBanda === 'mayor' ? 'major' : 'minor'];
          if (!re.test(String(state.autoComposerScale || '')) && scalePoolBand.length === 1 && typeof window.setAutoComposerScale === 'function') {
            window.setAutoComposerScale(scalePoolBand[0]);
            state.autoComposerSongScale = scalePoolBand[0];
            pushHistory(history.scale, scalePoolBand[0]);
            changed.scale = scalePoolBand[0];
          }
        }
      }
      // ESCALA FIJADA POR RECETA también en la rama de BANDA: esta rama elegía
      // del pool y RETORNABA antes del código del pin (línea ~1381) → el 'himno'
      // (scale: 'major') salía en menor/blues y no sonaba alegre (medido: 2 de
      // 12 himnos en mayor). El mismo contrato que los lamentos celtas.
      const recetaBandaScale = state.autoComposerSongRecipe && typeof state.autoComposerSongRecipe.scale === 'string'
        ? state.autoComposerSongRecipe.scale : null;
      if (recetaBandaScale && typeof window.setAutoComposerScale === 'function') {
        if (recetaBandaScale !== state.autoComposerScale) {
          window.setAutoComposerScale(recetaBandaScale);
          changed.scale = recetaBandaScale;
        }
        state.autoComposerSongScale = recetaBandaScale;
        pushHistory(history.scale, recetaBandaScale);
      } else if (scalePoolBand && scalePoolBand.length > 1 && typeof window.setAutoComposerScale === 'function') {
        const nextScaleBand = pickAvoiding(scalePoolBand, history.scale, state.autoComposerScale);
        if (nextScaleBand && nextScaleBand !== state.autoComposerScale) {
          window.setAutoComposerScale(nextScaleBand);
          state.autoComposerSongScale = nextScaleBand;
          pushHistory(history.scale, nextScaleBand);
          changed.scale = nextScaleBand;
        }
      }
      if (typeof window.resetAutoComposerPhraseMotif === 'function') window.resetAutoComposerPhraseMotif('song-cycle-reroll-band');
      asignarBajoDeLaCara(songRecipe, changed);
      if (typeof window.autoDjLog === 'function') window.autoDjLog(` Reroll (banda, tónica+escala+amp) [${genre}]: ${JSON.stringify(changed)}`);
      return changed;
    }

    // 0) MAQAM nuevo por canción (géneros con maqam, p.ej. arabic). Rotar el maqam
    // (bayati/hijaz/saba/rast/nahawand/kurd) cambia el "estilo/canción" árabe: el
    // generador maqam, la escala base y los microtonos lo siguen automáticamente.
    // Se hace ANTES y EN VEZ del reroll de escala genérico (el maqam decide la escala).
    const maqamName = (window.MaqamTuning && typeof window.MaqamTuning.getGenreMaqamName === 'function')
      ? window.MaqamTuning.getGenreMaqamName(genre) : null;
    if (maqamName && window.MaqamTuning && window.MaqamTuning.MAQAM_DEFINITIONS) {
      history.maqam = Array.isArray(history.maqam) ? history.maqam : [];
      // Pool PESADO hacia los maqamat más "exóticos": hijaz (el del encantador de
      // serpientes / danza del ombligo, con su 2ª aumentada) y los clásicos
      // bayati/saba aparecen más que los cuasi-occidentales (rast/nahawand/kurd).
      // Pool ACOTADO POR GÉNERO: arabic rota entre maqamat árabes; indian entre
      // ragas. MAQAM_DEFINITIONS es COMPARTIDO, así que NO se puede iterar entero
      // (arabic tocaría ragas indios y viceversa). Pesos hacia lo más característico.
      // TRAMPA LATENTE CERRADA (2026-08-09). Esta tabla incluía rast, nahawand y kurd — los
      // tres que la nota de abajo dice que el usuario vetó A OÍDO, dos veces, por "el árabe
      // perdió identidad" y "no parece árabe". El veto se aplicó al acoplamiento por subgénero
      // y al rotador intra-canción de arabic-rhythms, y aquí se quedó.
      //
      // Hoy no cambia nada y está comprobado: 60 rerolls seguidos dan hijaz 29, bayati 24,
      // saba 7 y ni un solo vetado, porque las cinco recetas de árabe (taqsim, baladi,
      // andalusi, saba, shaabi) están todas en SUBGENERO_MAQAM y por tanto maqamFirmaPool
      // nunca queda vacío. Pero el día que se añada una receta árabe sin entrada ahí, el
      // fallback es ESTE pool y volvería a colarse una canción en base mayor o menor
      // armónica. Se quita ahora, que el veto está documentado y la evidencia no cuesta.
      const GENRE_MAQAM_WEIGHTS = {
        arabic: { hijaz: 3, bayati: 2, saba: 2 },
        indian: { bhairav: 2, kafi: 1, bhairavi: 1 },
      };
      const weights = GENRE_MAQAM_WEIGHTS[genre] || { [maqamName]: 1 };
      const maqamPool = [];
      Object.keys(weights).forEach((m) => {
        if (!window.MaqamTuning.MAQAM_DEFINITIONS[m]) return;
        for (let w = 0; w < weights[m]; w += 1) maqamPool.push(m);
      });
      // ACOPLAR MAQAM AL SUBGÉNERO (2026-07-13, revisado): el maqam iba DESACOPLADO del subgénero
      // (un taqsim y un baladi podían salir con el mismo). Se acopla, PERO solo a maqames con el
      // color ÁRABE real — hijaz (2ª aumentada), bayati (2ª media-bemol), saba (distintivo). La v1
      // usó kurd (andalusí) y rast (shaabi) = los "cuasi-occidentales" (kurd es frigio PLANO SIN
      // cuartos de tono) → "el árabe perdió identidad". Fuera kurd/rast: taqsim→bayati, baladi→hijaz,
      // andalusi→hijaz (la descendente andaluza ES hijaz), saba→saba, shaabi→bayati. Todos con
      // microtono/2ª aumentada = sabor árabe garantizado. La escala del maqam sigue igual abajo.
      // v4 (oído 07-18 "se le ha ido la identidad al modo árabe"): la v3 reintrodujo
      // RAST razonando "es microtonal" — pero su base es MAYOR y el usuario ya lo había
      // vetado A OÍDO en su día (justo por "el árabe perdió identidad"). FUERA rast
      // otra vez, y esta vez para siempre: la teoría no gana a la oreja. Los pools
      // conservan la rotación (escala>2) SOLO entre maqamat de identidad inequívoca:
      // bayati/saba (cuarto de tono frigio) e hijaz (2ª aumentada).
      const SUBGENERO_MAQAM = { arabic: {
        taqsim: ['bayati', 'hijaz'], baladi: ['hijaz', 'bayati'], andalusi: ['hijaz'],
        saba: ['saba'], shaabi: ['bayati', 'hijaz'],
      } };
      const recetaNombreMaqam = String((state.autoComposerSongRecipe || {}).name || '').toLowerCase();
      const maqamFirmaPool = (SUBGENERO_MAQAM[genre] && SUBGENERO_MAQAM[genre][recetaNombreMaqam] || [])
        .filter((m) => window.MaqamTuning.MAQAM_DEFINITIONS[m]);
      // Publicar el pool de la FIRMA para el rotador intra-canción (arabic-rhythms):
      // sin esto rotaba sobre el pool del GÉNERO y una canción saba acababa en hijaz a
      // mitad — identidad de subgénero emborronada ("se arrastran/mezclan", oído 07-19).
      state.autoComposerMaqamPool = maqamFirmaPool.length ? maqamFirmaPool.slice() : null;
      if (maqamFirmaPool.length || maqamPool.length > 1) {
        const nextMaqam = maqamFirmaPool.length === 1
          ? maqamFirmaPool[0]
          : pickAvoiding(maqamFirmaPool.length ? maqamFirmaPool : maqamPool,
            history.maqam, state.autoComposerSongMaqam || maqamName);
        if (nextMaqam && nextMaqam !== state.autoComposerSongMaqam) {
          state.autoComposerSongMaqam = nextMaqam;
          pushHistory(history.maqam, nextMaqam);
          changed.maqam = nextMaqam;
          // La escala base del nuevo maqam pasa a ser la escala de la canción.
          const baseScale = (typeof window.MaqamTuning.getGenreMaqamScale === 'function')
            ? window.MaqamTuning.getGenreMaqamScale(genre) : null;
          if (baseScale && typeof window.setAutoComposerScale === 'function') {
            window.setAutoComposerScale(baseScale);
            state.autoComposerSongScale = baseScale;
            changed.scale = baseScale;
          }
        }
      }
      // La PERCUSIÓN árabe (darbuka) también rota su iqa (maqsum/baladi/saidi/...)
      // por canción → la batería cambia de ritmo, no solo la melodía.
      if (typeof window.applyArabicRhythmVariation === 'function') {
        const iqa = window.applyArabicRhythmVariation();
        if (iqa) {
          changed.iqa = iqa;
          // Publicar el iqa como variante de batería de la canción: el iqa ES el
          // patrón de percusión árabe, pero vivía solo en autoComposerArabicIqa y
          // eval:variety (que lee autoComposerSongDrumVariant) medía drums=1
          // "clavado" con la darbuka rotando de verdad (auditoría 07-17).
          state.autoComposerSongDrumVariant = 'iqa-' + iqa;
        }
      }
    }

    // 1) Escala nueva desde la whitelist del género (solo géneros SIN maqam; en
    // los de maqam la escala la decide el maqam de arriba).
    // Si el género no tiene perfil de melodía propio, usar el de 'mixed' como
    // fallback para que igualmente rote la escala entre canciones.
    const melodyProfiles = window.AUTO_COMPOSER_MELODY_PROFILES;
    // REPARTO DE PAPELES (2026-10-05): en mezcla de géneros la escala es del ALMA.
    const generoDeLaEscala = (!maqamName && window.RepartoDePapeles && window.RepartoDePapeles.generoDe('escala')) || genre;
    const melodyProfile = melodyProfiles && (melodyProfiles[generoDeLaEscala] || melodyProfiles[genre] || melodyProfiles.mixed);
    let scalePool = melodyProfile && Array.isArray(melodyProfile.preferredScales) ? melodyProfile.preferredScales : null;
    // Sesgo emocional: reordena el pool para que las escalas del modo de la emoción
    // vayan primero (pickAvoiding las prioriza si no son repetición reciente).
    if (scalePool && window.EmotionEngine && typeof window.EmotionEngine.biasScalePool === 'function') {
      scalePool = window.EmotionEngine.biasScalePool(scalePool);
    }
    // MODO SUEÑO — RED DE SEGURIDAD, no la escala del modo: desde el 07-29 cada fase de
    // SUENO_RECIPES fija su propio modo (ligero dórico, profundo menor, REM lidio,
    // hipnagogia frigio) y ese pin manda unas líneas más abajo, así que con el ciclo de
    // fases encendido (el defecto) este bloque NO decide nada. Solo actúa con
    // SUENO_CYCLES=false (receta única sin `scale`): ahí el pool de ingravidez mezcla
    // escalas tensas (arabic/hungarian/harmonicMinor/japanese, 2ª aumentada) que
    // desvelan, y se reduce a eolio — menor consonante y serena, sin el b2 frigio y sin
    // disparar los ornamentos celtas (dorian) ni el maqam (arabic).
    if (genre === 'ingravidez' && typeof window.isIngravidezSleepMode === 'function'
        && window.isIngravidezSleepMode()) {
      scalePool = ['aeolian'];
    }
    // PIN DE ESCALA POR RECETA: una receta puede FIJAR su modo. Los LAMENTOS de celta
    // (eresia/caoineadh/alala) exigen modo menor/dórico para que el duelo suene a duelo y
    // no a un reel alegre — el pool de celtic mezcla mixolydian/major (brillantes). Si la
    // receta activa del género actual trae `scale`, manda sobre el sorteo del pool y SE
    // SALTA la rotación de abajo (que, al evitar la escala actual, deshacía el pin).
    const recipeForScale = (state.autoComposerSongRecipe && state.autoComposerSongRecipe.genre === genre)
      ? state.autoComposerSongRecipe : null;
    // `knobDeEscala` (2026-10-14, goa Hijaz): la cara nombra el knob que apaga su pin, para el A/B a oído.
    const pinApagado = recipeForScale && typeof recipeForScale.knobDeEscala === 'string' && window[recipeForScale.knobDeEscala] === false;
    // El alma sin perfil de melodía (asia) presta la escala de SU cara (CapasDelAlma.escalaDeLaCaraDelAlma, 12-10).
    const escalaDeLaCaraDelAlma = (!maqamName && generoDeLaEscala !== genre && melodyProfiles && !melodyProfiles[generoDeLaEscala]
      && window.CapasDelAlma && typeof window.CapasDelAlma.escalaDeLaCaraDelAlma === 'function')
      ? window.CapasDelAlma.escalaDeLaCaraDelAlma(generoDeLaEscala) : null;
    const recipePinnedScale = escalaDeLaCaraDelAlma || (!maqamName && !pinApagado && recipeForScale && typeof recipeForScale.scale === 'string'
      ? recipeForScale.scale
      // El vamp modal de jazz trae su escala (band-composer, vampModal; knob JAZZ_MODAL_DE_VERDAD).
      : (!maqamName && recipeForScale && recipeForScale.vamp && window.JAZZ_MODAL_DE_VERDAD !== false ? recipeForScale.vamp.escala : null));
    if (recipePinnedScale && typeof window.setAutoComposerScale === 'function') {
      if (recipePinnedScale !== state.autoComposerScale) window.setAutoComposerScale(recipePinnedScale);
      state.autoComposerSongScale = recipePinnedScale;
      pushHistory(history.scale, recipePinnedScale);
      changed.scale = recipePinnedScale;
    }
    // LA ESCALA RESPETA EL MODO DE LA PROGRESIÓN DE LA CARA (2026-09-04, ficha de house:
    // soulful-house con I-vi-ii-V —mayor— sobre pentatónica MENOR = 11 choques de semitono
    // bajo×acordes, 5,4 % fuera de escala). La escala salía del pool del género y la
    // progresión de la cara por otro lado, sin mirarse. Si la cara declara progresión y el
    // motor la conoce, el pool se filtra al modo de su primer grado (mayúscula = mayor);
    // si el pool no tiene ninguna de ese modo, entra la escala franca del modo. Sin cara
    // con progresión, como antes.
    let scalePoolModo = scalePool;
    // LA ESCALA TIENE QUE CONTENER LAS RAÍCES DE LA CARA (2026-09-11): ver escalasQueContienenLasRaicesDeLaCara.
    if (!recipePinnedScale && !maqamName && recipeForScale && Array.isArray(scalePoolModo) && scalePoolModo.length) {
      const compatibles = escalasQueContienenLasRaicesDeLaCara(scalePoolModo, recipeForScale.progression);
      if (compatibles.length && compatibles.length < scalePoolModo.length) {
        scalePoolModo = compatibles;
        if (!compatibles.includes(state.autoComposerScale) && compatibles.length === 1 && typeof window.setAutoComposerScale === 'function') {
          window.setAutoComposerScale(compatibles[0]);
          state.autoComposerSongScale = compatibles[0];
          pushHistory(history.scale, compatibles[0]);
          changed.scale = compatibles[0];
        }
      }
    }
    if (!recipePinnedScale && !maqamName && scalePoolModo && scalePoolModo.length > 1) {
      const nextScale = pickAvoiding(scalePoolModo, history.scale, state.autoComposerScale);
      if (nextScale && nextScale !== state.autoComposerScale && typeof window.setAutoComposerScale === 'function') {
        window.setAutoComposerScale(nextScale);
        // Escala de la canción: el "scale-lock" de run-bar engancha aquí en vez
        // de a preferredScales[0] (siempre la misma) → la escala se mantiene
        // estable DENTRO de la canción pero varía ENTRE canciones.
        state.autoComposerSongScale = nextScale;
        pushHistory(history.scale, nextScale);
        changed.scale = nextScale;
      }
    }

    // 2) Tónica nueva desde el pool de roots del perfil.
    let profile = null;
    try { profile = typeof window.getAutoComposerGenreProfile === 'function' ? window.getAutoComposerGenreProfile() : null; } catch (e) { profile = null; }
    const rootPool = profile && Array.isArray(profile.roots) ? profile.roots : null;
    if (rootPool && rootPool.length > 1) {
      // Si venimos de un cambio de género, restringir el pool a las tónicas
      // armónicamente compatibles con la saliente (4ª/5ª/relativa). Si ninguna del
      // pool encaja, caer al pool completo (comportamiento de siempre, sin romper).
      let candidateRoots = rootPool;
      if (matchKeyToRoot != null) {
        const compatible = rootPool.filter((r) => rootHarmonicScore(matchKeyToRoot, r) >= 2);
        if (compatible.length) candidateRoots = compatible;
      }
      // SUITE: la tónica del movimiento la dicta el plan de la suite (I → V → I), no el pool.
      const raizDeSuite = (window.Suite && typeof window.Suite.raizPara === 'function') ? window.Suite.raizPara(state) : null;
      const raizSorteada = Number.isFinite(raizDeSuite) ? raizDeSuite : pickAvoiding(candidateRoots, history.root, state.autoComposerPhraseRoot);
      // EL GAMELAN NO SE TRANSPORTA (Asia 🏯, 11-09): la cara con `tonicaFija` lleva la raíz a esa clase, a la octava más
      // cercana, antes de que nada se componga (las teclas del pelog/selisir solo existen en su tónica).
      const tonicaDeLaCara = Number((state.autoComposerSongRecipe || {}).tonicaFija);
      const saltoALaCara = Number.isFinite(tonicaDeLaCara) && Number.isFinite(raizSorteada) ? ((((tonicaDeLaCara - raizSorteada) % 12) + 12) % 12) : 0;
      const nextRoot = Number.isFinite(raizSorteada) ? raizSorteada + (saltoALaCara > 6 ? saltoALaCara - 12 : saltoALaCara) : raizSorteada;
      if (Number.isFinite(nextRoot) && nextRoot !== state.autoComposerPhraseRoot) {
        state.autoComposerPhraseRoot = nextRoot;
        // CAMBIAR DE TONALIDAD INVALIDA LO ESCRITO (2026-09-06). La escala ya tenía su
        // limpieza; la TÓNICA no, y aquí se cambia a pelo. En el registro del usuario se veía
        // en CADA cambio de canción: tres o cuatro pistas a la vez entre el 22 % y el 62 % de
        // notas fuera, siempre en el primer compás del tema nuevo, con la escala igual o no.
        // Con la tónica movida, el material anterior no desafina "un poco": está en otra
        // tonalidad entera. Knob: window.FLUSH_AL_CAMBIAR_ESCALA = false (el mismo).
        try {
          if (typeof window.limpiarMaterialDeOtraTonalidad === 'function') {
            window.limpiarMaterialDeOtraTonalidad('tonica');
          }
        } catch (errorTonica) {
          if (window.RedDeFallos) window.RedDeFallos.avisar(errorTonica, 'reroll: limpiar al cambiar de tónica');
        }
        pushHistory(history.root, nextRoot);
        changed.root = nextRoot;
        if (matchKeyToRoot != null) changed.keyMatched = rootHarmonicScore(matchKeyToRoot, nextRoot);
      }
    }

    // 3) Instrumento/preset lead de la canción desde la paleta del género.
    // Si hay variante de hardtechno activa, su paleta de lead MANDA (timbres propios
    // del sub-estilo: casi-gabber→distorted/acid, melódico/darkwave→supersaw/pad...).
    let palette = (hardtechnoVariant && Array.isArray(hardtechnoVariant.leadPalette) && hardtechnoVariant.leadPalette.length)
      ? hardtechnoVariant.leadPalette.slice()
      : getLeadPalette(genre);
    // SUB-GÉNERO CELTA: la receta (irlandés/escocés/vasco/gaélico) FIJA su instrumento líder
    // idiomático — trikitixa(acordeón)/fiddle(violín)/gaita — para que el TIMBRE defina el
    // sub-estilo, en vez del sorteo genérico de la paleta. El resto del pipeline (anti-glitch,
    // banco cacheado, re-asignación de canal) ya lo aplica igual.
    // GOA añadido: sus caras (oldschool/forest/melodic/night) fijan lead acid/supersaw/reese —
    // presets SYNTH (sin carga de banco real, sin riesgo de corte) → el timbre define la cara.
    // BANDAS AÑADIDAS (2026-07-13): jazz/salsa/reggae/ska/funk/blues/soul/bossa fijan el SOLISTA
    // idiomático por subgénero (reggae roots→órgano Hammond, salsa mambo→trompeta, jazz bebop→
    // trompeta, funk soul→órgano...). Antes ese lead: se IGNORABA para estos géneros: el solista
    // se sorteaba al azar de getLeadPalette(genre) → un "roots" podía salir con guitarra en vez del
    // órgano que lo define (auditoría 2026-07-13). Ahora se honra. El pipeline de abajo mantiene la
    // seguridad móvil (skipUncachedBank conserva el lead actual si el banco real no está cacheado;
    // escritorio lo precarga) — no forzamos la carga en vivo como en celta (sin riesgo de corte).
    // GYPSYSWING añadido (auditoría 07-17): sus 6 recetas traían lead (violin/clarinet/
    // accordion/guitar-spanish) que se IGNORABA — un csardas podía salir con trompeta.
    // FLAMENCO añadido (auditoría 07-17): hoy inocuo (las 6 recetas traen guitar-flamenca)
    // pero deja el eje VIVO para variar el lead por palo sin tocar el gate otra vez.
    // TRANCE/LATIN/MEDIEVAL/ACUSTICO/WORLD añadidos (auditoría 2026-08-23): sus recetas
    // YA declaraban `lead:` (tr-dream→supersaw, medieval→bagpipe/organ, latin→trumpet/sax…)
    // pero este gate lo ignoraba — "intención declarada sin lector" otra vez. Los bancos
    // reales pasan por el mismo pipeline de abajo (precarga + skipUncachedBank), sin riesgo.
    const GENEROS_LEAD_POR_SUBGENERO = /^(celtic|balkan|balkanbeats|goa|psytrance|jazz|salsa|reggae|ska|funk|blues|soul|bossanova|edm|gypsyswing|flamenco|trance|latin|medieval|acustico|world|fusion|raggamuffin)$/;   // +balkanbeats/raggamuffin (2026-09-03, eval:variety lead=1: sus caras declaran lead y nadie lo aplicaba)   // fusion 2026-08-25: sus caras SON el timbre (big beat=distorted, art-pop=violin…)
    // LA LISTA BLANCA SE RETIRA (2026-09-09, el usuario: "no se parecen mucho a lo que dicen las
    // caras, ¿pasará en todos los géneros?" — sí). Medido: 208 de 430 caras declaran `lead` y esta
    // regex decidía cuáles se aplicaban; house (9 caras con lead, incluidas las tres de anoche),
    // hardtechno (6/6) y synthwave (3/10) NO estaban → letra muerta, el patrón "intención declarada
    // sin lector" de la memoria. Ahora vale la regla general: si la cara declara su solista, se toca.
    // La lista se conserva SOLO como documentación de quién lo tenía; ya no filtra.
    void GENEROS_LEAD_POR_SUBGENERO;
    if (state.autoComposerSongRecipe && typeof state.autoComposerSongRecipe.lead === 'string'
        && state.autoComposerSongRecipe.lead) {
      palette = [state.autoComposerSongRecipe.lead];
    } else palette = ventanaDeTimbrePorCara(palette, state.autoComposerSongRecipe);
    // ── FUSIÓN ES UNA BANDA, NO VEINTE ─────────────────────────────────────────────────
    // (2026-08-30, el usuario: "buscamos una banda fusion, no 20 bandas tocando cada una su
    // cara"). El bloque de arriba le daba a cada cara SU solista, y en fusion eso son 34
    // instrumentos distintos repartidos entre 28 caras: ney, oud, qanun, gaita, panflute,
    // kalimba, cello, acordeón… Cada canción la tocaba un instrumentista diferente, así que
    // el género no podía sonar a nadie: sonaba a un local de ensayo con veinte grupos
    // rotando. Es justo lo contrario de lo que es una banda de fusión.
    //
    // Una banda de fusión de verdad NO cambia de instrumento con el repertorio: toca
    // material de todas partes CON SUS INSTRUMENTOS. Ese es el gesto — un aire flamenco
    // con la guitarra eléctrica de la casa, un giro árabe con el sinte, un tema reggae con
    // el mismo clavinet de siempre. Lo que viaja entre caras es el REPERTORIO (tempo,
    // energía, groove, progresión, modo); la FORMACIÓN se queda.
    //
    // Aquí se traduce el solista que pedía la cara al miembro de la banda que le
    // corresponde. Las caras que ya piden un instrumento de la casa (la guitarra del crossover,
    // el clavinet del electro-funk, el distorted del big beat) pasan intactas.
    // Knob: window.FUSION_BANDA_UNICA = false devuelve los 34 solistas.
    if (String(genre).toLowerCase() === 'fusion' && window.FUSION_BANDA_UNICA !== false
        && Array.isArray(palette) && palette.length === 1) {
      // La formación: guitarra, teclados, metales y la máquina. Es lo que suena en TODAS
      // las canciones del género, y por eso se reconoce.
      const LA_BANDA = new Set(['guitar-electric', 'guitar-electric-clean', 'clavinet',
        'rhodes', 'organ', 'trumpet', 'sax', 'distorted', 'supersaw', 'acid', 'lead', 'pluck']);
      // A quién le toca tocar lo que pedía cada cara invitada. No es un empobrecimiento:
      // es el arreglo que haría la banda al llevarse ese material a su terreno.
      const QUIEN_LO_TOCA_EN_LA_BANDA = {
        ney: 'sax', oud: 'guitar-electric-clean', qanun: 'rhodes', saz: 'guitar-electric-clean',
        'guitar-flamenca': 'guitar-electric-clean', 'guitar-spanish': 'guitar-electric-clean',
        'transverse-flute': 'sax', flute: 'sax', panflute: 'sax', 'tin-whistle': 'sax',
        clarinet: 'sax', bagpipe: 'distorted', accordion: 'organ', 'folk-harp': 'rhodes',
        violin: 'lead', cello: 'lead', kalimba: 'pluck', 'tubular-bells': 'pluck',
        'piano-acoustic': 'rhodes', 'industrial-stab': 'distorted', banjo: 'guitar-electric-clean',
        trombone: 'trumpet', 'guitar-electric-jazz': 'guitar-electric-clean',
      };
      const pedido = String(palette[0] || '').toLowerCase();
      if (pedido && !LA_BANDA.has(pedido)) {
        palette = [QUIEN_LO_TOCA_EN_LA_BANDA[pedido] || 'guitar-electric'];
      }
    }
    // FUSIÓN: el bajo alterna con la cara vía `bassBank:` de la receta (2026-08-26,
    // segunda versión). La v1 usaba un campo propio (`bass:`) con escritor propio aquí —
    // y applyAutoComposerGenreInstrumentHint re-aplicaba el mapa (bass-electric) al ciclo
    // siguiente: el bajo de cuerda "se arrastraba por todas las canciones" pisando a la
    // receta. bassBank es el campo que getGenreTrackInstrument YA honra en el punto único
    // (como las recetas árabes): todos los consumidores lo ven y nadie lo pisa.
    // En MÓVIL, restringir el reroll del lead a presets synth (excluir bancos
    // reales). Elegir un banco real nuevo como lead haría que apply-instrument-layer
    // dispare loadInstrumentSamplerBank EN VIVO → bloqueo del hilo → corte de audio
    // (mismo fallo que [[autodj-genre-switch-audio-dropout]]; ver también
    // [[autodj-monotonia-stable-runtime]]: la estabilidad se pagaba con monotonía).
    // Los presets synth (lead/supersaw/pluck/rhodes/pad/organ...) se aplican sin
    // cargar buffers, así que el timbre del lead IGUALMENTE rota por canción sin
    // riesgo. Si la paleta es 100% bancos reales (p.ej. arabic = oud/ney), el pool
    // queda vacío y NO se toca el lead: se mantiene el banco ya cargado (su carácter)
    // en vez de meter un synth ajeno al género.
    // OJO DISFRAZ: en deploy IS_MOBILE_DEVICE=false en teléfonos reales → la rama "solo escritorio"
    // de abajo hacía fetch+DECODE de TODOS los bancos de la paleta DURANTE la reproducción en el
    // móvil (decode en main thread = trompicones). __NGM_REAL_MOBILE ve el teléfono de verdad.
    const isMobileForReroll = (typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE)
      || (typeof window !== 'undefined' && window.IS_MOBILE_DEVICE)
      || window.__NGM_REAL_MOBILE === true;
    // Precarga CACHEADA de los bancos reales de la paleta (solo escritorio): así,
    // cuando el reroll elija un banco nuevo (p.ej. arabic→violin/accordion) ya estará
    // cargado y NO habrá carga en vivo → sin micro-corte. preloadInstrumentBanks
    // cachea, así que en rerolls posteriores es no-op. En móvil se filtran abajo.
    // RADIO MÓVIL CON COLCHÓN LLENO (2026-08-23, A/B medido: el lead de rock se quedó 143 s en
    // guitar-electric en móvil mientras en escritorio pasó por órgano — la paleta real nunca
    // se precargaba en móvil y el filtro de abajo solo deja bancos cacheados). En radio el
    // audio sale de un colchón de ~26 s: una precarga (1-3 s de fetch+decode) cabe si el
    // colchón está ≥ 80 %. En directo móvil, sigue sin precargar.
    const radioConColchon = (typeof window.radioActiva === 'function') && window.radioActiva() === true
      && typeof window.radioColchonRatio === 'function' && Number(window.radioColchonRatio()) >= 0.8;
    if (isMobileForReroll && !radioConColchon && Array.isArray(palette) && palette.length
        && typeof window.radioActiva === 'function' && window.radioActiva() === true) {
      // Colchón aún corto (p.ej. el reroll del arranque): la paleta queda PENDIENTE y el
      // bucle de la radio la precarga cuando el colchón se llene (render-ahead-probe).
      const realBanksPendientes = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      window.__paletaLeadPendiente = palette.filter((b) => Object.prototype.hasOwnProperty.call(realBanksPendientes, b));
    }
    if ((!isMobileForReroll || radioConColchon) && Array.isArray(palette) && palette.length && typeof preloadInstrumentBanks === "function") {
      const realBanksLead = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      const paletteRealBanks = palette.filter((b) => Object.prototype.hasOwnProperty.call(realBanksLead, b));
      if (paletteRealBanks.length) {
        try {
          const preloadPromise = preloadInstrumentBanks(paletteRealBanks);
          if (preloadPromise && typeof preloadPromise.catch === "function") preloadPromise.catch(() => {});
        } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
      }
    }
    if (isMobileForReroll && Array.isArray(palette) && palette.length) {
      // MÓVIL: antes se excluían TODOS los bancos reales → ~18 géneros acústicos
      // (jazz/arabic/celtic/salsa/funk...) quedaban con pool 0 = el solista NUNCA
      // rotaba en móvil (auditoría "las canciones se parecen"). Pero el banco
      // PRIMARIO del género ya se carga en móvil de todos modos, y abajo existe
      // skipUncachedBank (anti-glitch). Basta excluir los NO cacheados: rotación
      // entre bancos ya calientes, cero carga en vivo, cero coste nuevo.
      const realBanksForLead = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      palette = palette.filter((leadEntry) =>
        !Object.prototype.hasOwnProperty.call(realBanksForLead, leadEntry)
        || (typeof isBankCached === 'function' && isBankCached(leadEntry)));
    }
    if (palette && palette.length) {
      const lastLead = state.autoComposerSessionLeadBank && state.autoComposerSessionLeadBank !== 'none'
        ? state.autoComposerSessionLeadBank
        : state.autoComposerSessionLeadPreset;
      const nextLead = pickAvoiding(palette, history.lead, lastLead);
      const realBanks = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      const nextIsRealBank = nextLead && Object.prototype.hasOwnProperty.call(realBanks, nextLead);
      // ANTI-GLITCH de cambio de canción: si el banco real elegido NO está cacheado, NO
      // cambiarlo en vivo (MANTENER el banco actual, que ya suena bien) — aplicarlo
      // dispararía loadInstrumentSamplerBank EN VIVO = corte/bucle. CLAVE: NO forzar otro
      // banco cacheado-pero-equivocado, que es lo que hacía que arabic abandonara el OUD y
      // tirara de ney/violin → "flautas saturan, oud se oye peor, pierde claridad". La
      // precarga async lo deja listo para una canción futura. Presets synth → siempre OK.
      // IDENTIDAD DE SUBGÉNERO POR LEAD REAL (celta: escocés=gaita, vasco=acordeón, irlandés=
      // fiddle): aquí el TIMBRE del lead ES el subgénero. Sin esto, un lead no-cacheado se saltaba
      // y TODO se quedaba en el violín ya cargado → "todas las canciones parecen el mismo
      // subgénero". Aceptamos un posible micro-corte de carga la PRIMERA vez que aparece cada
      // banco (luego ya está cacheado) a cambio de que el subgénero SE DISTINGA. La precarga async
      // de arriba reduce esos cortes. Antes un knob restauraba el
      // anti-glitch (cero cortes, menos variedad de timbre).
      // TERCERA APARICIÓN del typo celtic≠celta (2026-08-11; las otras dos: el arco de
      // secciones y la familia de recetas). Con /^celtic$/ el flag era false para el género
      // real ('celta') → ganaba el anti-glitch y el lead se quedaba clavado en el banco ya
      // cargado — exactamente lo que este mismo comentario advierte tres líneas arriba.
      // + INGRAVIDEZ/SUEÑO (2026-08-14, y responde al "¿faltan las melodías de flautas
      // que había antes en sueño?" del usuario): ahí el timbre del lead ES el carácter de
      // la canción igual que en celta — travesera, gaita, flauta, arpa y cello no son
      // cinco colores intercambiables, son cinco piezas distintas. Con el anti-glitch, el
      // PRIMER banco que se cachea (el arpa, que además es el fallback de identidad) gana
      // para siempre y los vientos no vuelven a salir: medido en los snapshots,
      // instrument=harp una y otra vez. Se acepta el mismo trade-off que celta —un posible
      // micro-corte la primera vez que aparece cada banco— a cambio de que el sorteo SUENE.
      // ÓRBITA queda fuera: su lead synth sideral es deliberado.
      const generoDeLeadPorIdentidad = String(genre).toLowerCase();
      // palimpsesto entra por lo mismo: su pool es de ataque/cola (campana, mazo, pulsada)
      // y con el anti-glitch se quedaba en el primero cacheado — o en el synth de fábrica.
      const esIngravidezNoOrbita = /^(ingravidez|sueno|sueño|palimpsesto)$/.test(generoDeLeadPorIdentidad)
        && !(typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode());
      // LA CARA ES IDENTIDAD EN TODOS LOS GÉNEROS CON CARAS (2026-09-03, eval:variety: salsa
      // 8/8 canciones con trompeta aunque sus caras piden piano, sax y flauta; bossa y
      // balkanbeats igual). El banco que pide la cara rara vez está cacheado en el instante
      // del sorteo (la precarga se dispara justo antes), y `skipUncachedBank` dejaba el
      // solista anterior. El trigger ya cae a preset mientras el banco llega, que es lo
      // que hacía celta desde julio.
      const caraDeclaraLead = GENEROS_LEAD_POR_SUBGENERO.test(String(genre))
        && typeof state.autoComposerSongRecipe?.lead === 'string' && true;
      const leadEsIdentidadSubgenero = ((/^(celtic|celta)$/.test(generoDeLeadPorIdentidad)
        || esIngravidezNoOrbita)
        && true) || caraDeclaraLead;
      // EL SORTEO NO PUEDE ESTAR LIMITADO A LO QUE YA SONÓ (2026-09-17, inventario de timbres):
      // el anti-glitch descartaba el banco no cacheado EN EL INSTANTE del sorteo, y un banco solo se
      // cachea si alguien lo pide — bucle cerrado. Medido en 60 caras: ocarina, hang, erhu y CP80
      // llevan en las paletas desde el 09-07 sin sonar una vez. Ahora se acepta el banco frío y se
      // pide su carga; mientras llega, el trigger cae a preset (lo que celta hace desde julio).
      const bancoFrio = nextIsRealBank && !leadEsIdentidadSubgenero
        && typeof isBankCached === 'function' && !isBankCached(nextLead);
      // Y NO SE APILA (2026-09-17): si ya hay una precarga en vuelo —la del cambio de género, que es
      // la que llena el hilo— este banco espera a la siguiente canción en vez de sumarse a ella.
      const precargaEnVuelo = typeof window.precargasDeBancosActivas === 'function'
        && window.precargasDeBancosActivas() > 0;
      if ((bancoFrio && !precargaEnVuelo)
          && typeof window.preloadInstrumentBanks === 'function') {
        try { window.preloadInstrumentBanks([nextLead]); } catch (e) { window.RedDeFallos?.avisar(e, 'preload del banco sorteado'); }
      }
      const skipUncachedBank = bancoFrio && false;
      if (nextLead && !skipUncachedBank) {
        if (nextIsRealBank) {
          state.autoComposerSessionLeadBank = nextLead;
          state.autoComposerSessionLeadPreset = null;
        } else {
          state.autoComposerSessionLeadPreset = nextLead;
          state.autoComposerSessionLeadBank = 'none';
        }
        // Marcar para qué género se eligió: apply-instrument-layer solo honra el
        // lead de sesión si coincide con el género actual (auto-corrige al cambiar
        // de género sin tener que limpiarlo en cada ruta de transición).
        state.autoComposerSessionLeadGenre = genre;
        pushHistory(history.lead, nextLead);
        changed.lead = nextLead;
        // ÓRBITA: estampar el timbre sideral en el SLOT del lead YA — la capa de
        // instrumento (apply-instrument-layer) solo corre en fronteras de frase y
        // con probabilidad, así que el harp/mic-sample heredado de ingravidez podía
        // seguir sonando MINUTOS tras entrar en órbita ("flautas terrenales").
        if (!nextIsRealBank && genre === 'ingravidez'
            && typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode()) {
          state.instrumentSamplerBank = 'none';
          state.instrumentPreset = nextLead;
          const selectorInstrumento = document.getElementById('instrumentSelect');
          if (selectorInstrumento) selectorInstrumento.value = nextLead;
          const selectorBanco = document.getElementById('instrumentSamplerBank');
          if (selectorBanco) selectorBanco.value = 'none';
        }
      }
    }

    // 3a-bis) RE-ASIGNAR el track del LEAD al banco sorteado (mismo patrón que el bass de
    // 3b): getGenreTrackInstrument ya devuelve el sessionLeadBank, pero el CANAL del lead
    // conservaba el banco de la canción anterior hasta un re-sync → el timbre sorteado
    // (arabic→gaita/violín/qanun) NO se oía: sonaba SIEMPRE el ensemble fijo (oud/ney).
    // Verificado en vivo: assignInstrumentToTrack('lead', bagpipe) hace sonar la gaita.
    // Solo bancos REALES cacheados (synth se resuelve por voz, no necesita re-asignar) y
    // distinto del actual. batch:true evita el invalidate/render/save global (1 vez/canción).
    if (state.autoComposerSessionLeadBank && state.autoComposerSessionLeadBank !== 'none'
        && state.autoComposerSessionLeadGenre === genre
        && typeof window.assignInstrumentToTrack === 'function') {
      const leadBankToAssign = state.autoComposerSessionLeadBank;
      const realBanksForAssign = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
      const esBancoRealLead = Object.prototype.hasOwnProperty.call(realBanksForAssign, leadBankToAssign);
      const leadBankCached = typeof isBankCached === 'function' && isBankCached(leadBankToAssign) && esBancoRealLead;
      // BANCO REAL SIN CACHEAR: DISPARAR su precarga. Sin esto el canal se quedaba con el banco AJENO del
      // género anterior (p.ej. fm-piano) y NUNCA se pedía este banco → nunca se cacheaba = "flamenco suena
      // a PIANO permanente" (verificado en navegador: forzar preloadInstrumentBanks lo cachea al instante).
      if (esBancoRealLead && !leadBankCached && typeof window.preloadInstrumentBanks === 'function') {
        // RETRY AL CACHEAR (oído 07-19 "los subgéneros se arrastran"): mismo PEGADO que
        // el bass (BassAudit ❌) pero en el LEAD — celtic fuerza el banco del subgénero
        // (escocés→bagpipe, vasco→accordion) aunque no esté cacheado, y sin retry el
        // canal conservaba el banco de la canción ANTERIOR toda la canción → "todos los
        // subgéneros suenan igual". Clon del retry del bass (3b): re-asignar al llegar,
        // si el género y el lead de sesión siguen siendo los mismos.
        const generoLeadEnCurso = String(genre || '').toLowerCase();
        try {
          const precargaLead = window.preloadInstrumentBanks([leadBankToAssign]);
          if (precargaLead && typeof precargaLead.then === 'function') {
            precargaLead.then(() => {
              const st2 = window.state || {};
              if (String(st2.autoComposerGenre || '').toLowerCase() !== generoLeadEnCurso) return;
              if (String(st2.autoComposerSessionLeadBank || '') !== leadBankToAssign) return;
              if (typeof isBankCached === 'function' && !isBankCached(leadBankToAssign)) return;
              if (typeof window.assignInstrumentToTrack !== 'function') return;
              // DEDUPE UNÍSONO (B#3): asignar el banco de lead a AMBOS 'lead' e 'instrument' daba
              // dos voces idénticas al unísono (la "doble trompeta" de salsa/balkan = flam/barro,
              // no una sección real). El banco de sesión va SOLO al track canónico 'lead'; el
              // 'instrument' conserva su timbre propio de la tabla.
              for (const leadTrack2 of (['lead'])) {
                const cur2 = String((st2.channels && st2.channels[leadTrack2] && st2.channels[leadTrack2].instrument) || '').toLowerCase();
                if (cur2 && cur2 !== leadBankToAssign) {
                  window.assignInstrumentToTrack(leadTrack2, leadBankToAssign, { batch: true });
                }
              }
            }).catch(() => { /* noop */ });
          }
        } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      }
      // Asignar: si está cacheado, siempre; si NO, solo en géneros que tienen fallback synth del timbre
      // (allowAtmosphericFallback en trigger-one-shot) → suenan a su instrumento synth mientras carga, no
      // al piano ajeno, y pasan al sample real al cachear. En el resto se mantiene el banco viejo (evita silencio).
      const generoConFallbackTimbre = /^(flamenco|ingravidez|ambient|newage|chillout|cinematic|dark)$/.test(String(genre).toLowerCase());
      if (leadBankCached || (esBancoRealLead && generoConFallbackTimbre)) {
        // DEDUPE UNÍSONO (B#3): banco de lead solo al track canónico 'lead' (ver nota arriba).
        for (const leadTrack of (['lead'])) {
          const cur = String((state.channels && state.channels[leadTrack] && state.channels[leadTrack].instrument) || '').toLowerCase();
          if (cur && cur !== leadBankToAssign) {
            window.assignInstrumentToTrack(leadTrack, leadBankToAssign, { batch: true });
            changed.leadAssigned = leadBankToAssign;
          }
        }
      }
    }

    // 3b) BAJO por sub-estilo (recetas con bassBank, p.ej. árabes): re-asignar el
    // track bass al banco de la receta en el límite de canción —
    // getGenreTrackInstrument ya devuelve el de la receta, pero el canal conserva
    // el banco de la canción anterior hasta un re-sync de género. Solo si el banco
    // está CACHEADO (la precarga del género los deja listos); si no, se mantiene
    // el actual (sin carga en vivo → sin corte, mismo patrón que el lead).
    asignarBajoDeLaCara(songRecipe, changed);

    // 3c) VARIANTE de KICK/BASS por canción (electrónicos). El kick y el bass se
    // SINTETIZAN (triggerKick/triggerBass), no son tracks de instrumento → su "tipo" no
    // se puede rerollear como el lead. En su lugar fijamos un ÍNDICE de variante por
    // canción que esas funciones leen para modular el timbre: cada tema tiene un kick
    // (punchy / distorted / 909 largo / clicky) y un bass (reese / sub / acid / drive)
    // distintos. Es justo "distintos kick/bass por canción". 4 variantes, evita repetir.
    // ── LA SEMILLA ESTABA MUERTA EN MEDIO CATÁLOGO (2026-09-05) ──────────────────
    // Este índice se sorteaba SOLO para la electrónica dura, y sin embargo lo leen NUEVE
    // consumidores repartidos por todo el catálogo: la variación de batería
    // (strudel-drum-variation), las capas expresivas, los TURNOS DE SOLO del jazz
    // (combo-solo-turns), la variante de bajo (trigger-bass), el registro del stab y dos
    // hashes del escritor de clips. En house, trance, psytrance, goa, dnb, dubstep,
    // breakbeat, synthwave y TODO lo no electrónico se quedaba congelado con lo que
    // hubiera dejado la última canción de electrónica dura — así que en jazz los turnos de
    // solo, la variante de bajo y la variación de batería eran idénticos canción tras
    // canción. El motor de "sonar distinto entre temas" existía, estaba cableado a nueve
    // sitios, y tenía la semilla desconectada en la mitad del catálogo.
    // Esto NO toca un solo número calibrado de los presets: es la misma variedad que ya
    // tenía la electrónica dura, ahora también para el resto.
    // (knob retirado el 2026-10-17: maduro, inlineado).
    const soloElectronicaDura = false;
    const isEdmForVariant = !soloElectronicaDura
      || !!(window.EdmEngine && typeof window.EdmEngine.isEdmGenre === 'function'
        && window.EdmEngine.isEdmGenre(genre))
      || /(industrial|hardtechno|gabber|hardcore|dark|techno|minimal|acid)/.test(genre);
    if (isEdmForVariant) {
      const variantCount = 4;
      const prevVariant = Number(state.autoComposerSongVariant);
      // LA VARIANTE ES IDENTIDAD DE CANCIÓN (2026-10-20, PLAN-DIEZ F5.2/F5.3): elige el patrón del stab de house, el
      // bombo, la variante de bajo y la de batería, y salía de Math.random. En la app variaba, pero el enlace ?n= no
      // la reproducía; en el arnés (página fresca, misma tirada) era SIEMPRE la 1: house, deep y tech house medían el
      // mismo stab [0,3,7,10,12] en 12 de 12 canciones. Por (género, nº), sin sal de sesión, como el resto de la identidad.
      const dadoDeLaVariante = window.Semillas
        ? window.Semillas.azar(String(genre), Number(state.autoComposerSongCounter) || 0, 'variante-de-cancion')
        : Math.random;
      let nextVariant = Math.floor(dadoDeLaVariante() * variantCount);
      if (Number.isFinite(prevVariant) && nextVariant === prevVariant) {
        nextVariant = (nextVariant + 1) % variantCount;
      }
      state.autoComposerSongVariant = nextVariant;
      changed.kickBassVariant = nextVariant;
    }

    // 4) Forzar motivo/contorno nuevo para que la melodía no clone la canción previa.
    if (typeof window.resetAutoComposerPhraseMotif === 'function') {
      window.resetAutoComposerPhraseMotif('song-cycle-reroll');
    }
    if (window.autoComposerPhrasePlan && typeof window.autoComposerPhrasePlan.expirePhrasePlan === 'function') {
      // No solo 'lead': en los géneros cuya voz principal vive en OTRO track (raggamuffin
      // → `melody`, varios electrónicos → `instrument`), expirar solo 'lead' dejaba su
      // plan de frase VIVO cruzando la frontera de canción → el mismo material melódico
      // dos canciones seguidas con timbre distinto (medido 2026-08-24: raggamuffin
      // repetía las primeras ~20 notas en parejas de canciones adyacentes).
      // Solo roles SOLISTAS: pad/chords/bass quedan fuera (su continuidad es armónica).
      for (const rolSolista of ['lead', 'melody', 'instrument', 'solo', 'guitar_lead']) {
        window.autoComposerPhrasePlan.expirePhrasePlan(rolSolista, 'song-cycle-reroll');
      }
    }

    if (typeof window.autoDjLog === 'function') {
      window.autoDjLog(` Reroll de canción [${genre}]: ${JSON.stringify(changed)}`);
    }
    if (window.Suite && typeof window.Suite.alRerollar === 'function') {
      try { changed.suite = window.Suite.alRerollar(state); } catch (e) { window.RedDeFallos?.avisar(e, 'Suite.alRerollar'); }
    }
    return changed;
  }

  // El enlace con ?bpm=/?tono= (EnlaceDeCancion) va DESPUÉS de todo el reroll: tiene varias salidas
  // tempranas y varios escritores de tónica, y lo pedido por el enlace debe ser lo último que se escribe.
  // Y ANTES, la devolución del bloqueo de tempo prestado, para que la canción siguiente tome su tempo.
  window.rerollAutoComposerSongVariation = function (genreKey, options) {
    const generoDelEnlace = String(genreKey || window.state?.autoComposerGenre || '');
    try { window.EnlaceDeCancion?.antesDeRerollar?.(generoDelEnlace); } catch (e) { window.RedDeFallos?.avisar(e, 'EnlaceDeCancion.antesDeRerollar'); }
    const cambios = rerollAutoComposerSongVariation(genreKey, options);
    try { window.EnlaceDeCancion?.aplicarAlRerollar?.(generoDelEnlace, cambios); } catch (e) { window.RedDeFallos?.avisar(e, 'EnlaceDeCancion.aplicarAlRerollar'); }
    try { window.TocarEncima?.alRerollar?.(); } catch (e) { window.RedDeFallos?.avisar(e, 'TocarEncima.alRerollar'); }
    // LA CANCIÓN ACABA DE ELEGIR SU TÓNICA: eso ES un cambio de raíz (2026-11-10, barrido de la caché del arnés: en 15 de
    // 128 grabaciones —techno, trance, acid, deephouse, psytrance, edm, dnb, ambient…— la tónica saltaba en el compás 7
    // de la intro y no volvía: siete compases en un tono y el resto de la canción en otro). El freno de modulación de
    // evolvePhraseRoot (16 compases desde el último cambio) contaba desde la canción ANTERIOR —o desde 64 al arrancar—,
    // así que la primera evolución de cada canción podía mover la tónica recién sorteada. Ahora cuenta desde aquí.
    if (window.state) window.state.autoComposerBarsSinceRootChange = 0;
    // El gamelan no se transporta (Asia 🏯, 11-09): su cara fija la tónica DESPUÉS del enlace, porque sus teclas no existen en otra.
    try { window.AsiaIdioma?.fijarTonicaDeLaCara?.(); } catch (e) { window.RedDeFallos?.avisar(e, 'AsiaIdioma.fijarTonicaDeLaCara'); }
    return cambios;
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[AutoComposer.RerollSongVariation] Modulo cargado');
  }
  // API de instrumentación (ver pickSongRecipe): fija la receta/palo para poder MEDIR
  // un cambio que solo actúa en ciertas recetas, sin depender del sorteo por canción.
  // LA ESCALA TIENE QUE CONTENER LAS RAÍCES DE LA CARA (2026-09-11, guardián check:escalaprogresion + decisión del
  // usuario "dales"). Tres barridos de fichas encontraron el mismo fallo en caras distintas: la escala sale del pool
  // del género y la progresión de la receta, y nadie comprobaba que casen — lofi "nocturno" (i-VII) sobre Mi
  // pentatónica mayor salía al 12 % de notas fuera. Devuelve las escalas del pool cuya madre (pentatónicas y blues
  // en su escala de siete; armónica y melódica como menor natural) contiene la raíz de cada grado SIN alterar de la
  // progresión. Los grados alterados (bII…) son cromatismo escrito y la V de una progresión menor, dominante.
  // Solo aplica fuera de banda: en banda los acordes salen de band-composer, no de la receta.
  function escalasQueContienenLasRaicesDeLaCara(pool, nombreProgresion) {
    const romanos = (typeof nombreProgresion === 'string' && window.HarmonyEngine && window.HarmonyEngine.progressions)
      ? window.HarmonyEngine.progressions[nombreProgresion] : null;
    if (!Array.isArray(pool) || !Array.isArray(romanos) || !romanos.length) return Array.isArray(pool) ? pool.slice() : [];
    const primerGrado = String(romanos[0] || '').replace(/[^ivIV]/g, '');
    const caraEnMenor = primerGrado === primerGrado.toLowerCase();
    const GRADOS = caraEnMenor ? { i: 0, ii: 2, iii: 3, iv: 5, v: 7, vi: 8, vii: 10 } : { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };
    const raices = [];
    for (const grado of romanos) {
      const limpio = String(grado || '').replace(/(maj7|m7b5|m7|dim|aug|sus\d?|7|9)$/i, '');
      const nombreGrado = limpio.replace(/^[b#]/, '').toLowerCase();
      const alterado = /^[b#]/.test(limpio) && !(caraEnMenor && /^b/.test(limpio) && ['iii', 'vi', 'vii'].includes(nombreGrado));
      if (alterado || !Number.isFinite(GRADOS[nombreGrado])) continue;
      if (caraEnMenor && /^V7?$/.test(limpio)) continue;
      raices.push(GRADOS[nombreGrado]);
    }
    const MADRE_PARA_RAICES = { minorPentatonic: 'minor', pentatonicMinor: 'minor', blues: 'minor', pentatonic: 'major',
      majorPentatonic: 'major', pentatonicMajor: 'major', harmonicMinor: 'minor', melodicMinor: 'minor' };
    const mapaDeEscalas = window.AUTO_COMPOSER_SCALE_MAP || {};
    return pool.filter((nombreEscala) => {
      const grados = mapaDeEscalas[MADRE_PARA_RAICES[nombreEscala] || nombreEscala];
      if (!Array.isArray(grados)) return true;   // escala desconocida: no se descarta a ciegas
      const clases = grados.map((g) => ((g % 12) + 12) % 12);
      return raices.every((raiz) => clases.includes(raiz));
    });
  }

  window.forceSongRecipe = function (nombre) {
    window.__forceSongRecipe = nombre ? String(nombre) : '';
    return window.__forceSongRecipe || '(sorteo normal)';
  };
  // Las CARAS de un género (2026-09-09, el usuario: "¿cómo se selecciona una cara?"): nombres de
  // la familia de recetas del género, en orden de tabla. Lo consume el selector del AutoDJ.
  window.recetasDelGenero = function (genre) {
    // Los géneros virtuales traen sus propias caras (ver poolDeCarasDelGeneroVivo): el selector
    // debe ofrecer las cuatro fases de sueño, no las de ingravidez.
    const pool = poolDeCarasDelGeneroVivo(genre, window.state);
    return Array.isArray(pool) ? pool.map((r) => String(r.name || r.subgenre || '')).filter(Boolean) : [];
  };
})();

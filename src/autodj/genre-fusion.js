/**
 * FUSIÓN DE GÉNEROS BANDA × ELECTRÓNICO
 * ============================================================================
 * El blend de géneros normal (genre-mixer.js) solo interpola tono y alterna el
 * generador melódico — se queda corto cuando los géneros son de mundos distintos
 * (banda con instrumentos reales vs electrónico con synths/4x4). Este módulo detecta
 * el cruce banda×electrónico y expone el ESTADO de la fusión para que otras capas
 * (bajo, batería, sidechain, instrumentos) monten un híbrido por CAPAS que suene bien.
 *
 * Mecánica del SLIDER de mezcla (autoComposerGenreBlend, 0..1):
 *   - El slider decide la BASE: <50% manda el primario, ≥50% el secundario (decanta).
 *   - La FUERZA de fusión es MÁXIMA al 50% (los dos mundos presentes) y NULA en los
 *     extremos (género puro). fusionStrength = min(blend, 1-blend) * 2.
 *   - edmAmount/bandAmount dosifican cuánto de cada mundo aportar a las capas.
 *
 */
(function() {
  'use strict';

  function isBandGenreLocal(genre) {
    if (typeof window.isBandGenre === 'function') return window.isBandGenre(genre);
    const bandSet = window.AUTO_COMPOSER_REAL_BAND_GENRES;
    return !!(bandSet && typeof bandSet.has === 'function' && bandSet.has(genre));
  }

  // Géneros maqam/étnicos (arabic/indian/...): no son "banda" ni "electrónico", pero SÍ
  // son un mundo ACÚSTICO (oud/ney/darbuka, melodía microtonal). Para la fusión cuentan
  // como acústico → "árabe + electrónica" hereda las capas (sub electrónico + pump).
  function hasMaqamLocal(genre) {
    return !!(window.MaqamTuning && typeof window.MaqamTuning.getGenreMaqamName === 'function'
      && window.MaqamTuning.getGenreMaqamName(genre));
  }

  // nativeamerican es étnico/acústico (flauta + tambor + drone) pero PENTATÓNICO
  // sin microtonos → no es maqam, así que hasMaqamLocal no lo reconoce. Lo listamos
  // aparte para que cuente como mundo acústico en las fusiones (igual que indian).
  const ETHNIC_ACOUSTIC_GENRES = new Set(['nativeamerican']);

  // Mundo ACÚSTICO = banda real O maqam/étnico (lo que se fusiona contra lo electrónico).
  function isAcousticWorld(genre) {
    if (isBandGenreLocal(genre) || hasMaqamLocal(genre) || ETHNIC_ACOUSTIC_GENRES.has(genre)) return true;
    // FLAMENCO NO ERA ACÚSTICO (oído 10-05, flamenco + techno: «lo único que cambia es el BPM»). Ni
    // banda ni maqam, así que la fusión por capas (sub, beat, pump) no entraba nunca; lo mismo celta,
    // balcán o country. El mundo CÁLIDO de caracter-de-genero es exactamente «lo tocado por personas».
    return !!(window.CaracterDeGenero && typeof window.CaracterDeGenero.mundoDe === 'function'
      && window.CaracterDeGenero.mundoDe(genre) === 'calido' && !isEdmGenreLocal(genre));
  }

  function isEdmGenreLocal(genre) {
    return !!(window.EdmEngine && typeof window.EdmEngine.isEdmGenre === 'function'
      && window.EdmEngine.isEdmGenre(genre));
  }

  const INACTIVE = { active: false };

  // MEMOIZACIÓN (2026-07-09): esta función se llamaba POR NOTA (schedule-note,
  // trigger-bass, real-drum-samples, mapa de instrumentos) recomputando lo mismo
  // decenas de veces por compás. La entrada solo depende del trío primario/
  // secundario/blend → caché de una entrada invalidada por clave.
  let fusionCacheClave = null;
  let fusionCacheValor = null;
  function getGenreFusion() {
    // Durante un CROSSFADE DJ de género (transición automática) secondaryGenre+blend están puestos,
    // pero eso NO es una fusión intencionada: es una transición transitoria. Tratarla como fusión hacía
    // sonar los dos géneros a la vez + prestar timbres (cello+darkpad+fm-piano juntos = "géneros
    // mezclados"). La fusión estable (elegida por el usuario) NO pone esta marca → sigue funcionando.
    if (window.__genreCrossfadeActive) return INACTIVE;
    const st = window.state || {};
    const primaryGenre = String(st.autoComposerGenre || '').toLowerCase();
    const secondaryGenre = String(st.autoComposerSecondaryGenre || 'none').toLowerCase();
    const blend = Math.max(0, Math.min(1, Number(st.autoComposerGenreBlend) || 0));
    if (secondaryGenre === 'none' || blend <= 0) return INACTIVE;
    // El reparto decide la base y cuánta alma entra (centro contenido incluido, ver reparto-de-papeles):
    // entra en la clave porque puede cambiar sin que cambie el blend.
    const reparto = (window.RepartoDePapeles && typeof window.RepartoDePapeles.actual === 'function') ? window.RepartoDePapeles.actual() : null;
    const repartoActivo = Boolean(reparto && reparto.activo);
    const claveFusion = primaryGenre + '|' + secondaryGenre + '|' + blend + '|' + (repartoActivo ? reparto.base + reparto.cantidadDeAlma : '');
    if (claveFusion === fusionCacheClave && fusionCacheValor) return fusionCacheValor;

    const primaryIsAcoustic = isAcousticWorld(primaryGenre);
    const primaryIsEdm = isEdmGenreLocal(primaryGenre);
    const secondaryIsAcoustic = isAcousticWorld(secondaryGenre);
    const secondaryIsEdm = isEdmGenreLocal(secondaryGenre);

    // Fusión SOLO si se cruzan los dos mundos (uno acústico=banda/maqam, otro
    // electrónico). Mezclas dentro del mismo mundo (rock+blues, techno+house) las
    // maneja bien el blend normal.
    const crossesWorlds = (primaryIsAcoustic && secondaryIsEdm) || (primaryIsEdm && secondaryIsAcoustic);
    if (!crossesWorlds) return INACTIVE;

    const bandGenre = primaryIsAcoustic ? primaryGenre : secondaryGenre;  // lado acústico
    const edmGenre = primaryIsEdm ? primaryGenre : secondaryGenre;

    // El slider decanta la base al pasar del 50%.
    const baseGenre = repartoActivo ? reparto.base : (blend <= 0.5 ? primaryGenre : secondaryGenre); // el centro es del primario
    const baseSide = isAcousticWorld(baseGenre) ? 'band' : 'edm';

    // Máxima al 50%, nula en los extremos (género puro).
    const fusionStrength = repartoActivo ? reparto.cantidadDeAlma : Math.max(0, Math.min(1, Math.min(blend, 1 - blend) * 2));

    fusionCacheClave = claveFusion;
    fusionCacheValor = {
      active: true,
      bandGenre,
      edmGenre,
      baseGenre,
      baseSide,             // 'band' | 'edm' — quién lleva la estructura/beat
      blend,
      fusionStrength,       // 0 en extremos, 1 al 50% (cuánto fusionar)
      edmAmount: blend,         // 0..1 — cuánto del mundo electrónico aportar
      bandAmount: 1 - blend,    // 0..1 — cuánto del mundo banda aportar
    };
    return fusionCacheValor;
  }

  // COMPATIBILIDAD para FUSIÓN: ¿suenan bien dos géneros mezclados a la vez? Devuelve 0..1. El
  // predictor dominante es la DISTANCIA DE TEMPO: ambos se generan al mismo state.bpm, así que si
  // sus tempos idiomáticos están lejos (blues ~85 vs hardtechno ~157 = 72 BPM), uno suena muy fuera
  // de su sitio = choque. Bonus si comparten mundo (banda×banda / edm×edm). Lo usa el AutoDJ (modo
  // mixed) para no auto-proponer pares que chocan, y la UI para avisar. Opt-out por consumidor.
  function getGenreBlendCompatibility(a, b) {
    const ga = String(a || '').toLowerCase();
    const gb = String(b || '').toLowerCase();
    if (!ga || !gb || ga === gb || ga === 'none' || gb === 'none') return 1;
    const T = window.AUTO_COMPOSER_GENRE_TEMPOS || {};
    const ta = T[ga];
    const tb = T[gb];
    let tempoScore = 0.5; // tempo desconocido → neutro
    if (ta && tb && Number(ta.min) > 0 && Number(tb.min) > 0) {
      const ca = (Number(ta.min) + Number(ta.max)) / 2;
      const cb = (Number(tb.min) + Number(tb.max)) / 2;
      tempoScore = Math.max(0, 1 - Math.abs(ca - cb) / 70); // ~70 BPM de diferencia = incompatible
    }
    const sameWorld = (isAcousticWorld(ga) && isAcousticWorld(gb)) || (isEdmGenreLocal(ga) && isEdmGenreLocal(gb));
    return Math.max(0, Math.min(1, sameWorld ? tempoScore + 0.15 : tempoScore));
  }

  // ==========================================================================
  // RESPIRACIÓN DE LAS CAPAS DE FUSIÓN — getFusionLayerAllowance(role, section)
  // ==========================================================================
  // El plan de respiración por secciones (SECTION_LAYER_PLAN) solo gobierna las
  // capas del género PRIMARIO: las capas EXTRA que esta fusión añade (sub
  // electrónico, beat 4x4, pump) quedaban fuera y sonaban SIEMPRE → "muro de
  // sonido denso" en el modo combinar. Este helper es su plan de respiración:
  // devuelve un multiplicador 0..1 por rol y sección (0 = la capa calla).
  //
  // Tres factores multiplicados:
  //   1. Tabla por sección: en break/outro las capas de fusión DESCANSAN, en
  //      intro entran a media luz, en build/peak a tope.
  //   2. Receta de fusión por canción (state.autoComposerFusionSongRecipe,
  //      la rerollea reroll-song-variation): cada canción la fusión tiene un
  //      carácter distinto (grave/club/sutil) → el lado secundario deja de ser
  //      estático canción a canción.
  //   3. Techo por presupuesto de densidad (professional-runtime-policy): en
  //      runtime vigilado/duro (móvil) la fusión añade menos capas simultáneas,
  //      con prioridad sub > beat > pump.
  const FUSION_ROLE_SECTION_ALLOWANCE = {
    intro:  { sub: 0.5, beat: 0,   pump: 0.4 },
    groove: { sub: 1,   beat: 0.6, pump: 0.7 },
    build:  { sub: 1,   beat: 1,   pump: 1 },
    break:  { sub: 0,   beat: 0,   pump: 0 },
    peak:   { sub: 1,   beat: 1,   pump: 1 },
    outro:  { sub: 0.4, beat: 0,   pump: 0 },
  };
  const FUSION_ROLE_PRIORITY = ['sub', 'beat', 'pump'];

  function fusionDensityRoleGate(role) {
    const policy = (typeof window.getAutoDjProfessionalRuntimePolicy === 'function')
      ? window.getAutoDjProfessionalRuntimePolicy() : null;
    const densityBudget = Number(policy && policy.densityBudget);
    if (!Number.isFinite(densityBudget) || densityBudget >= 1) return 1; // escritorio sano: sin techo
    // guarded (0.6) → 2 roles de fusión; safe (0.3) → solo el sub (el que da identidad).
    const maxSimultaneousFusionRoles = densityBudget >= 0.6 ? 2 : 1;
    return FUSION_ROLE_PRIORITY.indexOf(role) < maxSimultaneousFusionRoles ? 1 : 0;
  }

  function getFusionLayerAllowance(role, sectionName) {
    const fusion = getGenreFusion();
    if (!fusion.active) return 1; // sin fusión no hay capas extra que dosificar

    const sectionKey = (typeof window.normalizeSectionLayerPlanSection === 'function')
      ? window.normalizeSectionLayerPlanSection(sectionName)
      : 'groove';
    const sectionRow = FUSION_ROLE_SECTION_ALLOWANCE[sectionKey] || FUSION_ROLE_SECTION_ALLOWANCE.groove;
    let allowance = (sectionRow[role] != null) ? sectionRow[role] : 1;

    const songRecipe = window.state && window.state.autoComposerFusionSongRecipe;
    if (songRecipe) {
      const roleWeight = Number(songRecipe[role + 'Weight']);
      if (Number.isFinite(roleWeight)) allowance *= Math.max(0, Math.min(1, roleWeight));
    }

    allowance *= fusionDensityRoleGate(role);
    return Math.max(0, Math.min(1, allowance));
  }

  window.getGenreFusion = getGenreFusion;
  window.getGenreBlendCompatibility = getGenreBlendCompatibility;
  // EL BANDO DE LA CARA, EN UN SOLO SITIO (2026-09-22). La lista de caras MÁQUINA estaba copiada en
  // tres archivos (la partitura del director, la forma del arreglo y el timbre por bando) con la nota
  // "si se añade una cara allí, añadirla aquí" — o sea, tres sitios donde olvidarse. Aquí queda una.
  const CARAS_DE_MAQUINA = /^(bigbeat|rave|darkpop|dublento|cine|psicobeat|indusjungle|hardtek|flamenca|arabe|celta|balcan|clasica|ragga|trip|indietronica|art|fundamental|digitalduro|ebm|electrofrances|sintenocturno|riffsaturado|raiztribal|rabia|hard-?techno|industrial|synthwave|techno|acid|dark)/;
  function esCaraMaquinaDeFusion(caraOpcional) {
    let cara = String(caraOpcional || '');
    if (!cara) {
      try {
        const receta = (typeof window.getActiveSongRecipe === 'function') ? (window.getActiveSongRecipe() || {}) : {};
        cara = String(receta.subgenre || receta.name || '');
      } catch (e) { cara = ''; }
    }
    return CARAS_DE_MAQUINA.test(cara.toLowerCase());
  }
  window.esCaraMaquinaDeFusion = esCaraMaquinaDeFusion;

  window.getFusionLayerAllowance = getFusionLayerAllowance;
  window.isGenreFusionActive = function() { return getGenreFusion().active; };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[GenreFusion] módulo cargado');
})();

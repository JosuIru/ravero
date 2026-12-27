/**
 * ============================================================================
 * AUTO DJ KEY MODULATION
 * Sistema de modulaciones armónicas (key shifts) coordinadas con estructura.
 * ============================================================================
 *
 * Políticas:
 *  - Final chorus lift: +2 semitonos en el último chorus de la canción
 *  - Bridge shift: en bridge/dub/breakdown cambia a relativo (-3/-5st) según género
 *  - Post-break lift: tras un break/breakdown, +1 semitono en la vuelta al peak
 *
 * El shift se aplica vía state.autoComposerKeyShift que otros módulos leen.
 * band-composer.applyBandComposition suma este shift al chordRoot devuelto,
 * propagándose a toda la cadena (variation, hook injection, bass line).
 */

(function() {
  'use strict';

  const safeCall = window.safeCall || ((fn, ...args) => typeof fn === "function" ? fn(...args) : undefined);
  const clamp = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

  // ============================================
  // PERFILES DE MODULACIÓN POR GÉNERO
  // ============================================

  const GENRE_MODULATION_POLICY = {
    rock:     { finalChorusLift: 2, bridgeShift: 0,  postBreakLift: 1 },
    hardrock: { finalChorusLift: 2, bridgeShift: -3, postBreakLift: 1 },
    punk:     { finalChorusLift: 0, bridgeShift: 0,  postBreakLift: 0 },
    metal:    { finalChorusLift: 1, bridgeShift: -2, postBreakLift: 0 },
    grunge:   { finalChorusLift: 1, bridgeShift: -3, postBreakLift: 0 },
    funkrock: { finalChorusLift: 2, bridgeShift: -5, postBreakLift: 1 },
    blues:    { finalChorusLift: 0, bridgeShift: -3, postBreakLift: 0 },
    reggae:   { finalChorusLift: 2, bridgeShift: -3, postBreakLift: 1 },
    ska:      { finalChorusLift: 2, bridgeShift: -3, postBreakLift: 1 },
    house:    { finalChorusLift: 1, bridgeShift: 0,  postBreakLift: 2 },
    techno:   { finalChorusLift: 0, bridgeShift: 0,  postBreakLift: 1 },
    trance:   { finalChorusLift: 2, bridgeShift: -5, postBreakLift: 2 },
    drumandbass: { finalChorusLift: 1, bridgeShift: 0,  postBreakLift: 2 }, // clave canónica (antes 'dnb' = clave muerta: el lookup usa el género crudo 'drumandbass')
    dubstep:  { finalChorusLift: 0, bridgeShift: 0,  postBreakLift: 1 },
    trap:     { finalChorusLift: 1, bridgeShift: -3, postBreakLift: 0 },
    ambient:  { finalChorusLift: 0, bridgeShift: -5, postBreakLift: 0 },
    // Ingravidez: viaje tonal suave para la hora larga — shift modal en los puentes
    // (-5 = cuarta abajo) + lift suave tras los breaks. Con el reroll de tónica/escala
    // por canción (no-banda) → "movimientos" sin monotonía.
    ingravidez: { finalChorusLift: 2, bridgeShift: -5, postBreakLift: 2 },
    lofi:     { finalChorusLift: 0, bridgeShift: -3, postBreakLift: 0 },
    jazz:     { finalChorusLift: 2, bridgeShift: -5, postBreakLift: 1 },
    // Árabe: música maqam es mayormente monofónica y conserva la tónica.
    // Modulaciones occidentales suenan raras. Solo permitimos una quinta
    // en el puente (taqsim style) y lift suave en el final.
    arabic:   { finalChorusLift: 0, bridgeShift: -7, postBreakLift: 0 },
    // EDM extremos: hipnóticos, casi sin modulación (la estética es repetición)
    hardtechno:{finalChorusLift: 0, bridgeShift: 0,  postBreakLift: 0 },
    gabber:   { finalChorusLift: 0, bridgeShift: 0,  postBreakLift: 0 },
    goa:      { finalChorusLift: 0, bridgeShift: -5, postBreakLift: 2 },
    industrial:{finalChorusLift: 0, bridgeShift: -2, postBreakLift: 0 },
    // New age: como ambient pero aún más quieto — el lift final es un gesto de canción
    // pop y aquí rompería la contemplación; solo el descenso modal suave en el puente.
    newage:   { finalChorusLift: 0, bridgeShift: -5, postBreakLift: 0 },
    default:  { finalChorusLift: 1, bridgeShift: 0,  postBreakLift: 1 },
  };

  // Secciones "bajadas" típicas
  const BRIDGE_LIKE_SECTIONS = new Set(['bridge', 'dub', 'breakdown', 'break']);
  const CHORUS_LIKE_SECTIONS = new Set(['chorus', 'final', 'peak']);

  // ============================================
  // ESTADO
  // ============================================

  const modState = {
    lastSection: null,
    lastSectionIndex: -1,
    lastSongStartStep: -1,
    lastGenre: null,        // Para detectar cambio de género incluso con mismo songStartStep
    camePostBreak: false,   // Bandera: venimos de un break
    activeShift: 0,         // Shift efectivo aplicado
    targetShift: 0,         // Shift objetivo (para suavizado)
  };

  // ============================================
  // POLÍTICA
  // ============================================

  function isFinalChorus(sectionInfo, songStructure) {
    if (!sectionInfo || !Array.isArray(songStructure) || songStructure.length === 0) return false;
    const section = sectionInfo.section;
    if (!CHORUS_LIKE_SECTIONS.has(section)) return false;

    // Buscar el último chorus en la estructura
    let lastChorusIdx = -1;
    for (let i = songStructure.length - 1; i >= 0; i--) {
      if (CHORUS_LIKE_SECTIONS.has(songStructure[i].section)) {
        lastChorusIdx = i;
        break;
      }
    }
    return lastChorusIdx >= 0 && sectionInfo.index === lastChorusIdx;
  }

  // CON CARTA, ESTE MÓDULO CALLA (2026-10-16, revisión de la creación). Desde el 10-15 la carta
  // de la canción decide si hay viaje tonal: el plan tonal solo actúa cuando la idea del cuerpo
  // es `viaje` (más o menos una canción de cada ocho). Pero cuando el plan calla, mandaba esta
  // política fija, que sube el último estribillo SIEMPRE. Medido en el censo del 10-16: el último
  // estribillo subía +1/+2 semitonos en las 9 canciones de pop, rock y funk que NO tenían plan,
  // y el viaje planeado (excursión al IV, al V o al relativo, con vuelta) salía en 1 de 16. La
  // carta quería la subida rara y en su sitio, y por esta puerta se volvió el final de todas: el
  // cliché de camionero en el 100 % se oye como fórmula. Con carta, si la idea es `viaje` manda
  // el plan; si es otra, no se modula. Knob: window.CARTA_MANDA_LA_TONALIDAD = false (como antes).
  function laCartaDecideLaTonalidad() {
    if (window.CARTA_MANDA_LA_TONALIDAD === false) return false;
    const plan = (window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function') ? window.PlanDeCancion.actual() : null;
    return Boolean(plan && plan.ideaDelCuerpo);
  }

  function computeTargetShift(sectionInfo, songStructure, genre) {
    const policy = GENRE_MODULATION_POLICY[genre] || GENRE_MODULATION_POLICY.default;
    if (!sectionInfo) return 0;
    if (laCartaDecideLaTonalidad()) return 0;
    // Goa vive en UNA tónica: ver «GOA NO VIAJA» en tonal-plan.js (sin carta, su bridgeShift −5 la movía aquí).
    if (genre === 'goa' && window.GOA_TONICA_FIJA !== false) return 0;

    const section = sectionInfo.section;

    // 1. Bridge/Break shift
    if (BRIDGE_LIKE_SECTIONS.has(section)) {
      return policy.bridgeShift;
    }

    // 2. Final chorus lift
    if (isFinalChorus(sectionInfo, songStructure)) {
      // Combinar con post-break si aplica
      const lift = policy.finalChorusLift;
      const bonus = modState.camePostBreak ? policy.postBreakLift : 0;
      return lift + bonus;
    }

    // 3. Post-break lift general (cualquier peak/chorus tras break)
    if (CHORUS_LIKE_SECTIONS.has(section) && modState.camePostBreak) {
      return policy.postBreakLift;
    }

    // Default: sin shift
    return 0;
  }

  /**
   * Avanza el estado de modulación según la sección actual.
   * Se llama desde band-composer o bar-runner en cada bar.
   */
  function updateKeyModulation(sectionInfo) {
    const state = window.state || {};
    if (state.autoComposerKeyModulationEnabled === false) {
      state.autoComposerKeyShift = 0;
      modState.activeShift = 0;
      return 0;
    }
    if (!sectionInfo) return modState.activeShift;

    const genre = String(state.autoComposerGenre || '').toLowerCase();
    const songStructure = safeCall(window.getBandSongStructure, genre) || [];
    const songStartStep = Number(state.autoComposerSongStartStep) || 0;

    // Reiniciar en nueva canción o cambio de género (cubre loop con mismo songStartStep)
    const genreChanged = modState.lastGenre !== genre;
    if (songStartStep !== modState.lastSongStartStep || genreChanged) {
      modState.lastSongStartStep = songStartStep;
      modState.lastGenre = genre;
      modState.camePostBreak = false;
      modState.lastSection = null;
      modState.lastSectionIndex = -1;
      modState.activeShift = 0;
      modState.targetShift = 0;
      state.autoComposerKeyShift = 0;
    }

    // Detectar cambio de sección
    const sectionChanged = (
      sectionInfo.index !== modState.lastSectionIndex ||
      sectionInfo.section !== modState.lastSection
    );

    if (sectionChanged) {
      // Actualizar bandera post-break ANTES de recomputar
      if (modState.lastSection && BRIDGE_LIKE_SECTIONS.has(modState.lastSection)) {
        modState.camePostBreak = true;
      } else if (CHORUS_LIKE_SECTIONS.has(sectionInfo.section)) {
        // Si llegamos a chorus no-post-break, limpiar bandera tras usarla
        // Se consumirá al calcular target
      }

      // UNA SOLA AUTORIDAD SOBRE LA TÓNICA (2026-09-15). Mientras la canción tiene PLAN
      // TONAL, este módulo se calla: el plan decide la casa, se va y VUELVE, y eso solo se
      // oye como viaje si la casa es estable mientras tanto — por eso el propio plan ya apaga
      // las dos vías de deriva. Faltaba apagar ESTA, que se le escapó porque la cabecera del
      // plan la daba por inerte ("escribe en HarmonyEngine, que el compositor no lee"): es
      // verdad a medias, porque también escribe `autoComposerKeyShift`, y la tónica viva es
      // `phraseRoot + keyShift`. Resultado medido en ska: el plan decía C → D (pc 0 → pc 2) y
      // la tónica viva estaba en pc 1 —ni casa ni destino— por un post-break lift de +1
      // semitono de aquí. Dos autoridades sobre lo mismo, el patrón que ya mordió en el
      // acorde del momento, en el modo y en los faders.
      // Sin plan (familias que no modulan, o canción sin destino válido en el pool) este
      // módulo sigue mandando exactamente igual que antes.
      const mandaElPlanTonal = typeof window.planTonalActivo === 'function' && window.planTonalActivo();
      modState.targetShift = mandaElPlanTonal ? 0 : computeTargetShift(sectionInfo, songStructure, genre);
      modState.activeShift = modState.targetShift;

      // Consumir bandera post-break después de aplicar
      if (CHORUS_LIKE_SECTIONS.has(sectionInfo.section)) {
        modState.camePostBreak = false;
      }

      const shiftAnterior = Number(state.autoComposerKeyShift) || 0;
      state.autoComposerKeyShift = modState.activeShift;
      // RECONCILIAR LOS CLIPS YA ESCRITOS EN EL MISMO INSTANTE (2026-09-15). Esta es la
      // SEGUNDA autoridad que mueve la tónica viva —la primera es el plan tonal— y hasta
      // ahora nadie ponía al día los clips cuando cambiaba: la tónica salta aquí, y los
      // clips sellados con la anterior seguían sonando hasta que el mantenimiento del compás
      // SIGUIENTE los transponía. Un compás entero en dos tonalidades por cada cambio.
      // Medido en ska con `eval:viajetonal`: el peor momento era un post-break lift de +1
      // semitono (la tónica viva en pc 1 contra 84 clips en pc 0 — 724 notas), y el diario
      // del plan tonal estaba VACÍO en ese compás, o sea que no venía del plan sino de aquí.
      // Un semitono sostenido entre el bajo y el comping es el choque más audible que hay.
      if (modState.activeShift !== shiftAnterior && typeof window.reconciliarTonicaDeClips === 'function') {
        const raizDeFrase = Number(state.autoComposerPhraseRoot) || 48;
        window.reconciliarTonicaDeClips((((raizDeFrase + modState.activeShift) % 12) + 12) % 12);
      }

      if (modState.activeShift !== 0) {
        safeCall(window.autoDjLog,
          ` [KeyModulation] ${sectionInfo.section} -> shift ${modState.activeShift > 0 ? '+' : ''}${modState.activeShift}st`);
      }

      modState.lastSectionIndex = sectionInfo.index;
      modState.lastSection = sectionInfo.section;
    }

    return modState.activeShift;
  }

  /**
   * Lee el shift actual sin avanzar estado
   */
  function getCurrentKeyShift() {
    const state = window.state || {};
    return Number(state.autoComposerKeyShift) || 0;
  }

  /**
   * MODULACIÓN PREPARADA (auditoría composición 07-23, Fase 2): calcula el shift que
   * tendrá la SIGUIENTE sección SIN avanzar estado — el último compás de la sección
   * saliente puede así tocar la DOMINANTE del tono nuevo (el pivote clásico) en vez de
   * que el keyShift entre en seco. sectionLikeInfo: {section, index} de la sección próxima.
   */
  function getUpcomingKeyShift(sectionLikeInfo) {
    const state = window.state || {};
    if (state.autoComposerKeyModulationEnabled === false) return 0;
    if (!sectionLikeInfo) return null;
    const genre = String(state.autoComposerGenre || '').toLowerCase();
    const songStructure = safeCall(window.getBandSongStructure, genre) || [];
    return computeTargetShift(sectionLikeInfo, songStructure, genre);
  }
  window.getAutoDjUpcomingKeyShift = getUpcomingKeyShift;

  /**
   * Aplica el key shift a un rootMidi
   */
  function applyKeyShift(rootMidi) {
    const shift = getCurrentKeyShift();
    return clamp(Number(rootMidi) + shift, 24, 96);
  }

  function resetKeyModulation() {
    const state = window.state || {};
    modState.lastSection = null;
    modState.lastSectionIndex = -1;
    modState.lastSongStartStep = -1;
    modState.camePostBreak = false;
    modState.activeShift = 0;
    modState.targetShift = 0;
    state.autoComposerKeyShift = 0;
  }

  function getKeyModulationStatus() {
    const state = window.state || {};
    return {
      enabled: state.autoComposerKeyModulationEnabled !== false,
      currentShift: modState.activeShift,
      targetShift: modState.targetShift,
      lastSection: modState.lastSection,
      camePostBreak: modState.camePostBreak,
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const KeyModulationModule = {
    updateKeyModulation,
    getCurrentKeyShift,
    applyKeyShift,
    resetKeyModulation,
    getKeyModulationStatus,
    GENRE_MODULATION_POLICY,
  };

  window._autoDjKeyModulation = KeyModulationModule;

  window.updateAutoDjKeyModulation = updateKeyModulation;
  window.resetAutoDjKeyModulation = resetKeyModulation;

  console.log('[AutoDjKeyModulation] Modulo cargado');

})();

/**
 * DrumsPositionalSampler — generador de patrones de bateria variados.
 *
 * Carga assets/models/drums-positional-v1.json (entrenado por scripts/train/drums-positional.js)
 * y genera patrones nuevos usando probabilidad de hit por posicion + influencia de paso previo.
 *
 * API publica:
 *   window.DrumsPositionalSampler.generateTrack(genre, track, opts) -> [0|1, ...16]
 *   window.DrumsPositionalSampler.generatePattern(genre, opts) -> { kick, snare, hihat }
 *   window.DrumsPositionalSampler.isReady() -> boolean
 *   window.DrumsPositionalSampler.getModel() -> object
 *
 * Flag:  window.SYMBOLIC_SAMPLERS_ENABLED = false  (default: activo)
 *        Antes se documentaba aquí un `USE_LEARNED_DRUMS` propio; el interruptor se unificó
 *        en el de arriba y esta cabecera se quedó anunciando uno que NADIE LEE — apagarlo no
 *        hacía nada y el experimento devolvía "no era la batería aprendida" en falso.
 *        El consumo pasa por symbolic-composer (generateDrumsForGenre → isEnabled).
 */
(function() {
  'use strict';

  const MODEL_URL = 'assets/models/drums-positional-v1.json';
  const TRACKS = ['kick', 'snare', 'hihat'];

  const state = {
    model: null,
    modelLoadPromise: null
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function temperatureAdjust(probability, temperature) {
    if (!Number.isFinite(probability)) return 0;
    const temperatureSafe = Math.max(0.05, Number(temperature) || 1);
    return clamp(0.5 + (probability - 0.5) / temperatureSafe, 0, 1);
  }

  function getGenreDrumsTemperature(genreKey) {
    const map = window.AUTO_COMPOSER_LEARNED_DRUMS || {};
    const entry = map[genreKey];
    if (entry && Number.isFinite(entry.temperature)) return entry.temperature;
    return 1;
  }

  function getSectionDrumsProfile(sectionName) {
    const map = window.AUTO_COMPOSER_SECTION_DRUMS_PROFILES || {};
    const key = String(sectionName || '').toLowerCase();
    return map[key] || null;
  }

  // Géneros SIN datos propios en el modelo (Groove MIDI) que toman prestado el de
  // un pariente rítmico: salsa/latin → 'latin'. La FIRMA del género real
  // (AUTO_COMPOSER_GENRE_SIGNATURES, p.ej. la clave de salsa) se aplica igualmente
  // post-Bernoulli, así que la variación prestada nunca borra la seña.
  const MODEL_GENRE_ALIAS = { salsa: 'latin', reggaeton: 'latin' };

  function generateTrack(genreKey, trackKey, options) {
    if (!state.model || !state.model.byGenre) return null;
    const config = options || {};
    const genreTemperature = Math.max(0.05, Number(config.temperature) || getGenreDrumsTemperature(genreKey));
    const sectionProfile = config.section ? getSectionDrumsProfile(config.section) : null;
    const densityMult = sectionProfile && Number.isFinite(sectionProfile.density) ? sectionProfile.density : 1;
    const sectionTempMult = sectionProfile && Number.isFinite(sectionProfile.temperature) ? sectionProfile.temperature : 1;
    const temperature = genreTemperature * sectionTempMult;

    const genreModel = state.model.byGenre[genreKey]
      || state.model.byGenre[MODEL_GENRE_ALIAS[String(genreKey || '').toLowerCase()]];
    if (!genreModel) return null;
    const trackModel = genreModel[trackKey];
    if (!trackModel) return null;

    const stepsPerBar = state.model.stepsPerBar || 16;
    const hitProbability = trackModel.hitProbability || [];
    const neighborInfluence = trackModel.neighborInfluence || [];

    const pattern = new Array(stepsPerBar).fill(0);
    let previousHit = 0;

    for (let step = 0; step < stepsPerBar; step += 1) {
      const baseProbability = Number(hitProbability[step]) || 0;
      const neighborSlot = neighborInfluence[step] || {};
      const conditional = previousHit
        ? neighborSlot.whenPrevHit
        : neighborSlot.whenPrevRest;

      let effectiveProbability;
      if (Number.isFinite(conditional)) {
        effectiveProbability = 0.5 * baseProbability + 0.5 * conditional;
      } else {
        effectiveProbability = baseProbability;
      }

      let adjusted = temperatureAdjust(effectiveProbability, temperature) * densityMult;
      adjusted = clamp(adjusted, 0, 1);
      const hit = (typeof config.azar === 'function' ? config.azar() : Math.random()) < adjusted ? 1 : 0;
      pattern[step] = hit;
      previousHit = hit;
    }

    // Enforce firmas de genero: steps requeridos forzados a 1, prohibidos forzados a 0.
    // Ejecuta post-Bernoulli para preservar identidad del genero incluso en variantes.
    const signatures = window.AUTO_COMPOSER_GENRE_SIGNATURES || {};
    const trackSignature = signatures[genreKey] && signatures[genreKey][trackKey];
    if (trackSignature) {
      if (Array.isArray(trackSignature.required)) {
        for (const requiredStep of trackSignature.required) {
          if (requiredStep >= 0 && requiredStep < stepsPerBar) pattern[requiredStep] = 1;
        }
      }
      if (Array.isArray(trackSignature.forbidden)) {
        for (const forbiddenStep of trackSignature.forbidden) {
          if (forbiddenStep >= 0 && forbiddenStep < stepsPerBar) pattern[forbiddenStep] = 0;
        }
      }
    }

    return pattern;
  }

  function generatePattern(genreKey, options) {
    if (!state.model) return null;
    const result = Object.create(null);
    for (const track of TRACKS) {
      result[track] = generateTrack(genreKey, track, options);
    }
    return result;
  }

  // Acentos de velocidad por (genero, track, step). Aggressive genres pegan mas fuerte.
  // Valores > 1.0 son legales y generan hits mas intensos (clamp final a 1.25).
  // Genero "default" se usa para cualquier genero no listado.
  const VELOCITY_ACCENTS_BY_GENRE = {
    default: {
      kick:  { 0: 1.05, 4: 0.95, 8: 1.00, 12: 0.95, default: 0.85 },
      snare: { 4: 1.10, 12: 1.10, default: 0.35 },
      hihat: { 0: 1.00, 4: 0.95, 8: 0.95, 12: 0.95, default: 0.80 }
    },
    // SYNTHWAVE (2026-08-28, dimensión adornos 25/100 — la más baja de su perfil): sin
    // fila, sus tres pistas se atacaban con los acentos genéricos, o sea todas las notas
    // casi iguales. El género es de CAJA DE RITMOS de los 80 (LinnDrum, DMX): kick recto
    // y parejo —la máquina no se cansa—, caja ENORME en el backbeat (era la firma de la
    // década, con su reverb de puerta) y charles casi plano pero con el contratiempo
    // levemente por debajo, que es lo que hace que la rejilla respire sin sonar humana.
    synthwave: {
      kick:  { 0: 1.05, 4: 1.00, 8: 1.05, 12: 1.00, default: 0.92 },
      snare: { 4: 1.20, 12: 1.20, default: 0.30 },
      hihat: { 0: 0.95, 4: 0.92, 8: 0.95, 12: 0.92, default: 0.85 }
    },
    rock: {
      kick:  { 0: 1.10, 4: 0.95, 8: 1.10, 12: 0.95, default: 0.90 },
      snare: { 4: 1.15, 12: 1.15, default: 0.40 },
      hihat: { 0: 1.00, 4: 0.95, 8: 0.95, 12: 0.95, default: 0.80 }
    },
    // funkrock: los 16avos NO son planos — el charles alterna fuerte/flojo (eso ES el
    // groove) y la caja lleva fantasmas entre golpe y golpe.
    funkrock: {
      kick:  { 0: 1.12, 3: 0.85, 6: 0.90, 8: 1.05, 13: 0.85, default: 0.88 },
      snare: { 4: 1.18, 12: 1.18, default: 0.45 },
      hihat: { 0: 1.05, 2: 0.72, 4: 0.95, 6: 0.72, 8: 1.00, 10: 0.72, 12: 0.95, 14: 0.75, default: 0.70 }
    },
    // fusion: acentos de funk sobre kit 909 — charles fuerte/flojo en 16avos (el mece
    // del funk) y fantasmas de caja; el kick marca el the-one con anticipación.
    fusion: {
      kick:  { 0: 1.12, 6: 0.90, 8: 1.02, 14: 0.85, default: 0.88 },
      snare: { 4: 1.15, 12: 1.15, default: 0.45 },
      hihat: { 0: 1.02, 2: 0.72, 4: 0.95, 6: 0.72, 8: 1.00, 10: 0.72, 12: 0.95, 14: 0.75, default: 0.70 }
    },
    grunge: {
      kick:  { 0: 1.15, 6: 0.92, 8: 1.05, default: 0.88 },
      snare: { 4: 1.22, 12: 1.22, default: 0.38 },
      hihat: { 0: 0.95, 4: 0.90, 8: 0.90, 12: 0.90, default: 0.75 }
    },
    // Blues: caja SUAVE (escobillas/laid-back), no la pegada seca del rock. El
    // usuario: "el snare es muy agresivo para blues". Backbeat presente pero contenido,
    // ghosts muy suaves, kick y hihat relajados.
    blues: {
      kick:  { 0: 0.92, 8: 0.92, default: 0.72 },
      snare: { 4: 0.74, 12: 0.74, default: 0.22 },
      hihat: { 0: 0.78, 4: 0.72, 8: 0.74, 12: 0.72, default: 0.60 }
    },
    hardrock: {
      kick:  { 0: 1.18, 4: 1.00, 8: 1.18, 12: 1.05, default: 0.95 },
      snare: { 4: 1.22, 12: 1.22, default: 0.50 },
      hihat: { 0: 1.05, 4: 1.00, 8: 1.00, 12: 1.00, default: 0.85 }
    },
    metal: {
      kick:  { 0: 1.22, 4: 1.15, 8: 1.22, 12: 1.15, default: 1.05 },
      snare: { 4: 1.22, 12: 1.22, default: 0.55 },
      hihat: { 0: 1.05, 4: 1.00, 8: 1.00, 12: 1.00, default: 0.85 }
    },
    punk: {
      kick:  { 0: 1.18, 4: 1.10, 8: 1.18, 12: 1.10, default: 1.00 },
      snare: { 4: 1.22, 12: 1.22, default: 0.55 },
      hihat: { 0: 1.05, 4: 1.00, 8: 1.00, 12: 1.00, default: 0.90 }
    },
    industrial: {
      kick:  { 0: 1.22, 4: 1.22, 8: 1.22, 12: 1.22, default: 1.10 },
      snare: { 4: 1.18, 12: 1.18, default: 0.45 },
      hihat: { default: 0.85 }
    },
    dubstep: {
      kick:  { 0: 1.22, 10: 1.18, default: 1.00 },
      snare: { 8: 1.22, default: 0.55 },
      hihat: { default: 0.90 }
    },
    drumandbass: {
      kick:  { 0: 1.18, 10: 1.12, default: 0.95 },
      snare: { 4: 1.22, 12: 1.22, default: 0.50 },
      hihat: { default: 0.85 }
    },
    trap: {
      kick:  { 0: 1.18, 6: 1.05, default: 0.90 },
      snare: { 8: 1.22, default: 0.45 },
      hihat: { default: 0.90 }
    },
    goa: {
      kick:  { 0: 1.12, 4: 1.12, 8: 1.12, 12: 1.12, default: 0.95 },
      snare: { 4: 1.05, 12: 1.05, default: 0.60 },
      hihat: { default: 0.88 }
    },
    techno: {
      kick:  { 0: 1.15, 4: 1.15, 8: 1.15, 12: 1.15, default: 0.95 },
      snare: { 4: 1.08, 12: 1.08, default: 0.40 },
      hihat: { default: 0.82 }
    },
    hardtechno: {
      kick:  { 0: 1.30, 4: 1.30, 8: 1.30, 12: 1.30, default: 1.10 },
      snare: { 4: 1.20, 12: 1.20, default: 0.50 },
      hihat: { default: 0.92 }
    },
    house: {
      kick:  { 0: 1.08, 4: 1.02, 8: 1.08, 12: 1.02, default: 0.92 },
      snare: { 4: 1.12, 12: 1.12, default: 0.42 },
      hihat: { default: 0.80 }
    },
    trance: {
      kick:  { 0: 1.10, 4: 1.10, 8: 1.10, 12: 1.10, default: 0.95 },
      snare: { 4: 1.15, 12: 1.15, default: 0.45 },
      hihat: { default: 0.85 }
    },
    dark: {
      kick:  { 0: 1.15, default: 0.95 },
      snare: { 8: 1.10, default: 0.40 },
      hihat: { default: 0.75 }
    },
    // Smooth genres estan en default o ligeramente mas suaves.
    lofi: {
      kick:  { 0: 0.95, 8: 0.90, default: 0.75 },
      snare: { 4: 0.95, 12: 0.95, default: 0.35 },
      hihat: { default: 0.72 }
    },
    ambient: {
      kick:  { default: 0.70 },
      snare: { default: 0.50 },
      hihat: { default: 0.65 }
    },
    reggae: {
      kick:  { 8: 1.10, default: 0.85 },
      snare: { 8: 1.05, default: 0.45 },
      hihat: { default: 0.78 }
    },
    ska: {
      kick:  { 0: 1.05, 8: 1.05, default: 0.85 },
      snare: { 4: 1.12, 12: 1.12, default: 0.40 },
      hihat: { default: 0.85 }
    },

    // ── Electrónicos que caían al `default` (2026-07-29) ────────────────────────
    // El `default` de esta tabla es un groove de ROCK/POP: kick fuerte en el 1, más
    // flojo en el 2 y el 4. Aplicado a un 4x4 le quita al bombo justo lo que lo
    // define — que los cuatro pulsos peguen IGUAL. Ocho géneros salían así.
    //
    // Y el hihat de los electrónicos que ya estaban solo tiene `default`, sin acentos
    // por posición: el hat A CONTRATIEMPO (steps 2/6/10/14) es la firma de psytrance y
    // acid —el "boom-tss"— y nadie lo estaba marcando. Los acentos solo modulan golpes
    // que YA existen en el patrón, así que marcarlos no añade hits donde no los hay.
    gabber: {
      kick:  { 0: 1.32, 4: 1.32, 8: 1.32, 12: 1.32, default: 1.15 },  // el kick ES el género
      snare: { 4: 1.10, 12: 1.10, default: 0.20 },                     // sin fantasmas: no hay sitio
      hihat: { default: 0.70 }
    },
    hardcore: {
      kick:  { 0: 1.26, 4: 1.26, 8: 1.26, 12: 1.26, default: 1.12 },
      snare: { 4: 1.15, 12: 1.15, default: 0.28 },
      hihat: { default: 0.78 }
    },
    psytrance: {
      kick:  { 0: 1.14, 4: 1.14, 8: 1.14, 12: 1.14, default: 0.95 },
      snare: { 4: 1.02, 12: 1.02, default: 0.25 },                     // apenas hay caja
      // El offbeat manda; los pulsos fuertes se quedan en el `default` bajo, tapados
      // por el bombo. Eso es el "boom-tss".
      hihat: { 2: 1.00, 6: 1.00, 10: 1.00, 14: 1.00, default: 0.50 }
    },
    acid: {
      kick:  { 0: 1.10, 4: 1.08, 8: 1.10, 12: 1.08, default: 0.92 },
      snare: { 4: 1.05, 12: 1.05, default: 0.30 },
      hihat: { 2: 0.98, 6: 0.98, 10: 0.98, 14: 0.98, default: 0.58 }   // open hat en el "and"
    },
    minimal: {
      // Aquí el bombo NO es el protagonista: lo que se mueve son los hats. Dinámica
      // estrecha a propósito — el minimal vive de cambios pequeños muy repetidos.
      kick:  { 0: 1.04, 4: 1.00, 8: 1.02, 12: 1.00, default: 0.90 },
      snare: { 4: 0.92, 12: 0.92, default: 0.28 },
      hihat: { 2: 0.90, 6: 0.95, 10: 0.90, 14: 0.95, default: 0.62 }
    },
    techhouse: {
      kick:  { 0: 1.10, 4: 1.04, 8: 1.08, 12: 1.04, default: 0.92 },
      snare: { 4: 1.10, 12: 1.10, default: 0.34 },
      hihat: { 2: 0.92, 6: 0.90, 10: 0.92, 14: 0.90, default: 0.68 }
    },
    deephouse: {
      // La versión cálida y contenida de house: todo un punto por debajo.
      kick:  { 0: 1.04, 4: 0.98, 8: 1.02, 12: 0.98, default: 0.88 },
      snare: { 4: 1.00, 12: 1.00, default: 0.30 },
      hihat: { 2: 0.85, 6: 0.88, 10: 0.85, 14: 0.88, default: 0.60 }
    },
    breakbeat: {
      // El único de este grupo que NO es 4x4: el bombo va sincopado y la caja lleva
      // fantasmas de verdad (por eso su `default` de snare es alto, como el de funkrock).
      kick:  { 0: 1.12, 10: 0.98, default: 0.86 },
      snare: { 4: 1.16, 12: 1.16, default: 0.50 },
      hihat: { 0: 0.95, 4: 0.85, 8: 0.90, 12: 0.85, default: 0.72 }
    }
  };

  // Sintetiza velocities de un track segun (genero, track, step, section boost).
  // Ademas aplica multiplicador global window.LEARNED_AGGRESSION (default 1.0).
  // `azar` (2026-10-29): el dado sembrado de quien lo pida (grooveSostenido); sin él, Math.random como siempre.
  function synthesizeVelocities(trackKey, hits, genreKey, velocityBoost, azar = Math.random) {
    const byGenre = VELOCITY_ACCENTS_BY_GENRE;
    const genreAccents = byGenre[genreKey] && byGenre[genreKey][trackKey];
    const fallbackAccents = byGenre.default && byGenre.default[trackKey];
    const accents = genreAccents || fallbackAccents || {};
    const defaultVelocity = accents.default || 0.85;
    const aggressionMult = Number.isFinite(Number(window.LEARNED_AGGRESSION))
      ? Number(window.LEARNED_AGGRESSION)
      : 1;
    const totalBoost = (Number.isFinite(velocityBoost) ? velocityBoost : 1) * aggressionMult;
    return hits.map((hit, step) => {
      if (!hit) return 0;
      const positional = accents[step];
      const base = Number.isFinite(positional) ? positional : defaultVelocity;
      const boosted = base * totalBoost;
      // Clamp 1.35: permite aggressive genres pegar hasta MIDI 135 (clampea a 120 en aplicacion).
      return clamp(boosted + (azar() - 0.5) * 0.08, 0.2, 1.35);
    });
  }

  // Aplica el CARÁCTER de la sección (intro pelada, build/chorus empujando,
  // breakdown vacía) transformando kick/snare/hihat — pero NUNCA viola la firma del
  // género (required se mantiene, forbidden no se enciende). Así el cambio de sección
  // se NOTA sin perder la identidad del groove.
  function applySectionDrumCharacter(result, character, genreKey) {
    if (!character || typeof character !== 'object') return result;
    const signatures = window.AUTO_COMPOSER_GENRE_SIGNATURES || {};
    const sig = signatures[genreKey] || {};
    const esRequerido = (track, step) => sig[track] && Array.isArray(sig[track].required) && sig[track].required.includes(step);
    const esProhibido = (track, step) => sig[track] && Array.isArray(sig[track].forbidden) && sig[track].forbidden.includes(step);
    const fijar = (track, step, encender) => {
      if (encender && esProhibido(track, step)) return;   // no romper la firma
      if (!encender && esRequerido(track, step)) return;
      if (!Array.isArray(result[track]) || step >= result[track].length) return;
      result[track][step] = encender ? 1 : 0;
      const velKey = `${track}Velocity`;
      if (Array.isArray(result[velKey])) {
        result[velKey][step] = encender ? (result[velKey][step] || 0.7) : 0;
      }
    };

    // SNARE
    if (character.snare === 'drop') {
      for (let s = 0; s < result.snare.length; s += 1) fijar('snare', s, false);
    } else if (character.snare === 'backbeat') {
      for (let s = 0; s < result.snare.length; s += 1) {
        if (s !== 4 && s !== 12) fijar('snare', s, false);
      }
    }
    // HIHAT
    if (character.hihatThin) {
      for (let s = 0; s < result.hihat.length; s += 1) {
        if (s % 4 !== 0) fijar('hihat', s, false);     // deja solo negras
      }
    } else if (character.hihatDouble) {
      // SUTIL: añade SOLO las corcheas (steps 2,6,10,14), no todas las semicorcheas.
      // Antes rellenaba los 8 contratiempos = "pared de hihat / batería loca". Ahora
      // sube de negras a corcheas (sensación de energía) sin frenesí.
      [2, 6, 10, 14].forEach((s) => fijar('hihat', s, true));
    }
    // KICK
    if (character.kickThin) {
      for (let s = 0; s < result.kick.length; s += 1) {
        if (s !== 0) fijar('kick', s, false);          // deja solo el tiempo 1
      }
    } else if (character.kickFour) {
      // Refuerza solo el pulso PRINCIPAL (0 y 8), no los cuatro tiempos (eso hacía
      // kick+snare a la vez en cada backbeat = demasiado denso en rock).
      [0, 8].forEach((s) => fijar('kick', s, true));
    }
    return result;
  }

  function generatePatternWithVelocities(genreKey, options) {
    const hits = generatePattern(genreKey, options);
    if (!hits || !hits.kick || !hits.snare || !hits.hihat) return null;
    const config = options || {};
    const sectionProfile = config.section ? getSectionDrumsProfile(config.section) : null;
    const velocityBoost = sectionProfile && Number.isFinite(sectionProfile.velocityBoost)
      ? sectionProfile.velocityBoost
      : 1;
    const result = {
      kick: hits.kick,
      snare: hits.snare,
      hihat: hits.hihat,
      kickVelocity: synthesizeVelocities('kick', hits.kick, genreKey, velocityBoost, config.azar),
      snareVelocity: synthesizeVelocities('snare', hits.snare, genreKey, velocityBoost, config.azar),
      hihatVelocity: synthesizeVelocities('hihat', hits.hihat, genreKey, velocityBoost, config.azar)
    };
    // El club arranca con el pulso (2026-10-20, ver clubArrancaConElPulso en schedule-note): el perfil de intro
    // adelgazaba bombo y charles (kickThin/hihatThin) justo en los géneros cuya intro ES bombo y charles.
    const introDeClubPlena = typeof window.clubArrancaConElPulso === 'function'
      && window.clubArrancaConElPulso('hihat', config.section) && /intro/i.test(String(config.section || ''));
    if (sectionProfile && sectionProfile.character && !introDeClubPlena) {
      applySectionDrumCharacter(result, sectionProfile.character, genreKey);
    }
    return result;
  }

  // Fuerza una micro-variación en el hihat alternando UN step de contratiempo libre
  // (que no sea required/forbidden de la firma del género) → garantiza que el patrón
  // difiera del compás anterior sin romper la identidad del groove. Ajusta velocity.
  function forzarVariacionHihat(learned, genreKey) {
    if (!learned || !Array.isArray(learned.hihat)) return;
    const signatures = window.AUTO_COMPOSER_GENRE_SIGNATURES || {};
    const firma = signatures[genreKey] && signatures[genreKey].hihat;
    const requeridos = firma && Array.isArray(firma.required) ? firma.required : [];
    const prohibidos = firma && Array.isArray(firma.forbidden) ? firma.forbidden : [];
    const bloqueado = (step) => requeridos.includes(step) || prohibidos.includes(step);
    const candidatos = [1, 3, 5, 7, 9, 11, 13, 15].filter((s) => s < learned.hihat.length && !bloqueado(s));
    if (!candidatos.length) return;
    const step = candidatos[Math.floor(Math.random() * candidatos.length)];
    learned.hihat[step] = learned.hihat[step] ? 0 : 1;
    if (Array.isArray(learned.hihatVelocity)) {
      learned.hihatVelocity[step] = learned.hihat[step] ? 0.7 : 0;
    }
  }

  // Picker global: decide por probabilidad si usar variante aprendida o canonica.
  // Mantiene ornamentaciones (crash, tom, rimshot, hihatOpenness) del patron canonico.
  //
  // canonicalOverride: si se pasa, sobreescribe el lookup desde window.DRUMMER_PATTERNS.
  //   Util para BandComposer que tiene sus propios patterns por (genero, seccion).
  function pickDrummerBasePattern(genreKey, canonicalOverride) {
    const canonicalFallback = window.DRUMMER_PATTERNS && (window.DRUMMER_PATTERNS[genreKey] || window.DRUMMER_PATTERNS.rock);
    const canonical = canonicalOverride || canonicalFallback;
    if (!canonical) return null;
    // Activo por defecto. Opt-out explicito con SYMBOLIC_SAMPLERS_ENABLED = false.
    if (window.SYMBOLIC_SAMPLERS_ENABLED === false) return canonical;
    if (!state.model) return canonical;

    // SWING (jazz/blues/bossa): el modelo aprendido (Groove MIDI) casi NO tiene jazz →
    // saca golpes dispersos al azar SIN swing → "la percusión no suena a jazz". Para estos
    // géneros usamos SIEMPRE el patrón CANÓNICO autorado (ride swing + caja en 2 y 4 + kick
    // suave), que es lo que define el oído como jazz. No se aprende; se autora.
    const SWING_GENRES = new Set(['jazz', 'blues', 'bossanova', 'bossa']);
    if (SWING_GENRES.has(String(genreKey || '').toLowerCase())) return canonical;

    // OFFBEAT (reggae/ska): el modelo aprendido (Groove MIDI) casi no tiene reggae/ska →
    // saca BACKBEAT genérico (kick 1+3, snare 2+4) y se pierde su seña — el ONE-DROP de
    // reggae (kick+snare juntos, NADA en el 1) y el snare/hats al CONTRATIEMPO del ska.
    // Esos patrones están autorados en DRUMMER_PATTERNS (drums-rhythm.js); forzamos el
    // canónico para que reggae/ska SE IDENTIFIQUEN ("falta fidelización").
    const OFFBEAT_DRUM_GENRES = new Set(['reggae', 'ska']);
    if (OFFBEAT_DRUM_GENRES.has(String(genreKey || '').toLowerCase())) return canonical;

    // ETÉREOS (ingravidez): su seña es el VACÍO percusivo (latido lejano sin caja).
    // El modelo (Groove MIDI) no tiene estos géneros → con los acentos default metía
    // caja/groove genérico que rompía la suspensión ("demasiado tambor/caja").
    // Siempre el patrón canónico autorado (drums-rhythm.js / band-composer).
    const ETHEREAL_DRUM_GENRES = new Set(['ingravidez']);
    if (ETHEREAL_DRUM_GENRES.has(String(genreKey || '').toLowerCase())) return canonical;

    // LA CARA QUE TRAE SU GROOVE (2026-10-29, espiado en hardrock): el patrón que llega es el de la variante de la cara
    // (shuffle, galope, medio tiempo, boom-bap, guaguancó, la marcha de riffsaturado…) y el modelo —que no conoce ninguno— lo
    // cambiaba en los picos por su backbeat: medido, shuffle-duro, hammond-setentas, galope-heavy e himno-estadio sonaban
    // en el estribillo con el MISMO bombo (X..XX...XXX.X...). Si la cara declara `drumVariant`, manda lo escrito.
    const recetaDelGroove = window.state && window.state.autoComposerSongRecipe;
    if (recetaDelGroove && recetaDelGroove.drumVariant
        && String(recetaDelGroove.genre || '').toLowerCase() === String(genreKey || '').toLowerCase()) return canonical;

    // 0.85 (antes 0.20): el modelo de groove ENTRENADO (Groove MIDI) gobierna el
    // beat la mayoría de los compases. Con 0.20 el 80% caía a la tabla fija
    // DRUMMER_PATTERNS → "la batería suena siempre igual" y drumsGenerated≈0. Igual
    // que el fix de melodía (LEARNED_MELODY_CHANCE 0.3→0.9). El patrón aprendido solo
    // sustituye kick/snare/hihat; crash/tom/fills canónicos se conservan.
    // Override: window.LEARNED_DRUMS_CHANCE.
    // ROCK-FAMILY: el backbeat (snare FUERTE en 2 y 4 + kick en 1/3) es la SEÑA del
    // rock. El modelo Bernoulli a 0.85 lo difumina compás a compás (snare cae en
    // sitios distintos) → "la batería no suena clara de género". Bajamos la chance a
    // 0.45 SOLO para rock/metal/punk/grunge: el backbeat canónico gobierna la mayoría
    // de los compases (identidad clara) y el modelo aporta variedad el resto — sin
    // volver al 0.20 que sonaba "siempre igual". Override global: LEARNED_DRUMS_CHANCE.
    const ROCK_BACKBEAT_GENRES = new Set(['rock', 'hardrock', 'metal', 'punk', 'grunge', 'funkrock']);
    // SALSA/LATIN: la CLAVE canónica gobierna (con las secciones diferenciadas de
    // DRUM_PATTERNS) y el modelo prestado ('latin' por alias) entra ~40% de los
    // compases como variación — antes 0% (sin alias, siempre canónico clónico:
    // repetición 0.911 en el auditor audible).
    const CLAVE_DRUM_GENRES = new Set(['salsa', 'latin']);
    const genreLower = String(genreKey || '').toLowerCase();
    const defaultChance = ROCK_BACKBEAT_GENRES.has(genreLower) ? 0.45
      : (CLAVE_DRUM_GENRES.has(genreLower) ? 0.4 : 0.85);
    const chance = Number.isFinite(Number(window.LEARNED_DRUMS_CHANCE))
      ? Number(window.LEARNED_DRUMS_CHANCE)
      : defaultChance;

    // Section-aware: pasar seccion actual al generador para que module density+temperature.
    const sectionName = String(window.state?.autoComposerBandSection || window.state?.autoComposerMacroPhase || '').toLowerCase();

    // LO QUE LA BANDA ESCRIBIÓ A PROPÓSITO NO ES UN GROOVE (2026-11-05, espiado con el arnés en pop: 7 de 8 redobles
    // salían como backbeat plano y los 7 estribillos perdían el ride). El modelo solo sabe tocar el compás de groove: un
    // redoble, o un compás sin backbeat (el paro del puente, la caja que sube), se quedan tal cual los escribió la banda.
    if (!esCompasDeGroove(canonical)) return canonical;

    if (window.BATERIA_SOSTIENE_EL_GROOVE !== false) {
      return grooveSostenido(genreKey, canonical, chance, sectionName);
    }
    if (Math.random() >= chance) return canonical;
    let learned = generatePatternWithVelocities(genreKey, { section: sectionName || undefined });
    if (!learned) return canonical;

    // ANTI-REPETICIÓN: el patrón aprendido es Bernoulli por step → por puro azar
    // puede salir IDÉNTICO al del compás anterior ("la batería repite el mismo
    // compás"). Garantizamos cambio: si coincide con el anterior, REINTENTAMOS
    // generar (hasta 3 veces) y, si aún así es igual, forzamos una micro-mutación en
    // un step "fantasma" del hihat (no de la firma del género) → siempre suena
    // distinto sin perder la identidad del groove. Igual que el iqa árabe garantiza
    // ritmo nuevo cada 8 compases.
    const firmaPatron = (p) => `${p.kick.join('')}|${p.snare.join('')}|${p.hihat.join('')}`;
    if (!state._lastLearnedSig) state._lastLearnedSig = Object.create(null);
    const firmaAnterior = state._lastLearnedSig[genreKey];
    let intentos = 0;
    while (firmaAnterior && firmaPatron(learned) === firmaAnterior && intentos < 3) {
      const reintento = generatePatternWithVelocities(genreKey, { section: sectionName || undefined });
      if (reintento) learned = reintento;
      intentos += 1;
    }
    if (firmaAnterior && firmaPatron(learned) === firmaAnterior) {
      forzarVariacionHihat(learned, genreKey);
    }
    state._lastLearnedSig[genreKey] = firmaPatron(learned);

    // Logging visible cuando se activa una variante aprendida.
    // Flag window.LEARNED_DRUMS_LOG = false silencia.
    if (window.LEARNED_DRUMS_LOG !== false) {
      const kickStr = learned.kick.map((v) => v ? 'X' : '.').join('');
      const snareStr = learned.snare.map((v) => v ? 'X' : '.').join('');
      const hihatStr = learned.hihat.map((v) => v ? 'X' : '.').join('');
      console.log(`[LearnedDrums] ${genreKey} kick=${kickStr} snare=${snareStr} hihat=${hihatStr}`);
    }

    return conOrnamentosDelCanonico(learned, canonical);
  }

  // El patrón aprendido pone kick/snare/hihat; crash, toms, rimshot y apertura del charles
  // siguen siendo los del patrón escrito para la sección.
  // Compás de groove = ni redoble ni paro: la caja da al menos uno de los dos backbeats (pasos 4 y 12).
  function esCompasDeGroove(canonical) {
    if (!canonical || canonical._fill || canonical._solo) return false;
    const caja = canonical.snare;
    if (!Array.isArray(caja)) return true;
    return Boolean(caja[4] || caja[12]);
  }

  // EL ESTRIBILLO EN EL RIDE (2026-11-05): si la banda pasó la mano al ride, el charles va en el pie; el modelo trae
  // su charles a corcheas y borraba el cambio de color. Con ride, ride y pie se quedan; el modelo pone bombo y caja.
  function conOrnamentosDelCanonico(learned, canonical) {
    const enElRide = Array.isArray(canonical.ride) && canonical.ride.some(Boolean);
    if (enElRide) {
      return {
        kick: learned.kick.slice(),
        snare: learned.snare.slice(),
        hihat: Array.isArray(canonical.hihat) ? canonical.hihat.slice() : learned.hihat.slice(),
        kickVelocity: learned.kickVelocity ? learned.kickVelocity.slice() : null,
        snareVelocity: learned.snareVelocity ? learned.snareVelocity.slice() : null,
        hihatVelocity: canonical.hihatVelocity ? canonical.hihatVelocity.slice() : null,
        hihatOpenness: canonical.hihatOpenness ? canonical.hihatOpenness.slice() : null,
        ride: canonical.ride.slice(),
        crash: canonical.crash ? canonical.crash.slice() : null,
        tom: canonical.tom ? canonical.tom.slice() : null,
        rimshot: canonical.rimshot ? canonical.rimshot.slice() : null,
        _learned: true
      };
    }
    return {
      kick: learned.kick.slice(),
      snare: learned.snare.slice(),
      hihat: learned.hihat.slice(),
      kickVelocity: learned.kickVelocity ? learned.kickVelocity.slice() : null,
      snareVelocity: learned.snareVelocity ? learned.snareVelocity.slice() : null,
      hihatVelocity: learned.hihatVelocity ? learned.hihatVelocity.slice() : null,
      hihatOpenness: canonical.hihatOpenness ? canonical.hihatOpenness.slice() : null,
      crash: canonical.crash ? canonical.crash.slice() : null,
      tom: canonical.tom ? canonical.tom.slice() : null,
      rimshot: canonical.rimshot ? canonical.rimshot.slice() : null,
      _learned: true
    };
  }

  // EL BATERÍA SOSTIENE EL GROOVE (2026-10-20, ronda ciega: el usuario reconoce el motor en 10 de 10
  // estilos). Grabado con el arnés, en pop el bombo cambiaba de figura en CADA compás y la caja
  // abandonaba el 2 o el 4 (compases con caja solo en el 4, o en la «e» del 3): el modelo Bernoulli
  // tiraba un patrón nuevo por compás, sin memoria, y la ANTI-REPETICIÓN de arriba prohibía además
  // repetir el anterior — repetía el compás anterior el 2 % de las veces, frente al 11-16 % de los
  // bateristas de Groove MIDI medidos CON sus fantasmas y su desajuste humano (sin ellos, la
  // figura de bombo y caja casi no se mueve en ocho compases). Un batería elige un groove para la
  // sección y lo sostiene; responde en el último compás de la frase de cuatro (el bombo de la
  // segunda mitad cambia) y redobla al final de la de ocho (eso lo ponen los fills, aparte).
  // Así que aquí se decide UNA vez por sección —aprendido o escrito, y cuál de los aprendidos—
  // y de las tiradas del modelo se queda con la más TÍPICA, para que el sorteo no fije durante
  // ocho compases una figura rara. Knob: window.BATERIA_SOSTIENE_EL_GROOVE = false (como antes).
  // La tirada más verosímil a secas es la MODA paso a paso: calla todo golpe por debajo del 50 %, y en
  // pop el bombo del 3 (0,37) no salía nunca — versos enteros con un solo bombo en el 1. Por eso
  // primero manda la DENSIDAD (golpes por pieza como los del modelo, ~2,8 de bombo en pop) y solo
  // entre las que la respetan, la más verosímil.
  const TIRADAS_PARA_EL_GROOVE = 12;
  const grooveDeLaSeccion = Object.create(null);

  function puntuacionDelPatron(genreKey, patron) {
    const genreModel = state.model.byGenre[genreKey]
      || state.model.byGenre[MODEL_GENRE_ALIAS[String(genreKey || '').toLowerCase()]];
    if (!genreModel) return { desvioDeDensidad: 0, logVerosimilitud: 0 };
    let logVerosimilitud = 0;
    let desvioDeDensidad = 0;
    for (const track of TRACKS) {
      const probabilidades = genreModel[track]?.hitProbability || [];
      const golpesEsperados = probabilidades.reduce((suma, probabilidad) => suma + (Number(probabilidad) || 0), 0);
      const golpes = patron[track].reduce((suma, golpe) => suma + (golpe ? 1 : 0), 0);
      desvioDeDensidad += Math.abs(golpes - Math.round(golpesEsperados));
      patron[track].forEach((golpe, paso) => {
        const probabilidad = clamp(Number(probabilidades[paso]) || 0, 0.02, 0.98);
        logVerosimilitud += Math.log(golpe ? probabilidad : 1 - probabilidad);
      });
    }
    return { desvioDeDensidad, logVerosimilitud };
  }

  function grooveMasTipico(genreKey, sectionName, azar) {
    let mejor = null;
    let mejorPuntuacion = null;
    for (let tirada = 0; tirada < TIRADAS_PARA_EL_GROOVE; tirada += 1) {
      const candidato = generatePatternWithVelocities(genreKey, { section: sectionName || undefined, azar });
      if (!candidato) continue;
      const puntuacion = puntuacionDelPatron(genreKey, candidato);
      const gana = !mejorPuntuacion
        || puntuacion.desvioDeDensidad < mejorPuntuacion.desvioDeDensidad
        || (puntuacion.desvioDeDensidad === mejorPuntuacion.desvioDeDensidad && puntuacion.logVerosimilitud > mejorPuntuacion.logVerosimilitud);
      if (gana) { mejor = candidato; mejorPuntuacion = puntuacion; }
    }
    return mejor;
  }

  // La respuesta del cuarto compás: el bombo de la segunda mitad sale de otra tirada del modelo;
  // caja y charles se quedan, que son los que dicen «sigue siendo el mismo groove».
  function respuestaDelCuartoCompas(genreKey, groove, sectionName, azar) {
    const otroBombo = generateTrack(genreKey, 'kick', { section: sectionName || undefined, azar });
    if (!otroBombo) return groove;
    const respuesta = { ...groove, kick: groove.kick.slice(), kickVelocity: groove.kickVelocity ? groove.kickVelocity.slice() : null };
    const mitad = Math.floor(respuesta.kick.length / 2);
    for (let paso = mitad; paso < respuesta.kick.length; paso += 1) respuesta.kick[paso] = otroBombo[paso];
    const velocidadesNuevas = synthesizeVelocities('kick', respuesta.kick, genreKey, 1, azar);
    if (respuesta.kickVelocity) {
      for (let paso = mitad; paso < respuesta.kick.length; paso += 1) respuesta.kickVelocity[paso] = velocidadesNuevas[paso];
    }
    return respuesta;
  }

  function grooveSostenido(genreKey, canonical, chance, sectionName) {
    const estado = window.state || {};
    const compas = Number(estado.autoComposerBarCounter) || 0;
    const cancion = Number(estado.autoComposerSongVariant) || 0;
    let sostenido = grooveDeLaSeccion[genreKey];
    const seccionNueva = !sostenido || sostenido.seccion !== sectionName || sostenido.cancion !== cancion
      || compas < sostenido.compasDeInicio;
    if (seccionNueva) {
      // LA MISMA CANCIÓN, LA MISMA BATERÍA (2026-10-29): con Math.random el enlace ?n= no repetía su batería — la
      // tirada de «¿groove aprendido o el escrito?» y el groove mismo salían distintos cada vez. Dado sembrado por
      // (género, canción, sección, compás de inicio); la respuesta del cuarto compás, por su compás.
      const dadoDeLaSeccion = window.Semillas ? window.Semillas.dadoDelCompas('groove-sostenido', genreKey, sectionName, compas) : Math.random;
      const aprendido = dadoDeLaSeccion() < chance ? grooveMasTipico(genreKey, sectionName, dadoDeLaSeccion) : null;
      sostenido = { seccion: sectionName, cancion, compasDeInicio: compas, aprendido, compas: -1, patron: null };
      grooveDeLaSeccion[genreKey] = sostenido;
    }
    if (!sostenido.aprendido) return canonical;
    // Dos llamadas en el mismo compás (la fusión pide la batería de su género electrónico aparte)
    // reciben el mismo patrón.
    if (sostenido.compas !== compas) {
      const compasEnLaSeccion = compas - sostenido.compasDeInicio;
      const patron = (compasEnLaSeccion % 4 === 3)
        ? respuestaDelCuartoCompas(genreKey, sostenido.aprendido, sectionName,
          window.Semillas ? window.Semillas.dadoDelCompas('groove-respuesta', genreKey, sectionName, compas) : Math.random)
        : sostenido.aprendido;
      sostenido.compas = compas;
      sostenido.patron = patron;
    }
    return conOrnamentosDelCanonico(sostenido.patron, canonical);
  }

  function loadModel() {
    if (state.modelLoadPromise) return state.modelLoadPromise;
    state.modelLoadPromise = fetch(MODEL_URL, window.MODEL_FETCH_OPTS || { cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((model) => {
        state.model = model;
        console.log(`[DrumsPositionalSampler] Modelo v${model.version} cargado (${model.stats?.genres || 0} generos, ${model.stats?.totalPatterns || 0} patrones)`);
        return model;
      })
      .catch((error) => {
        console.warn('[DrumsPositionalSampler] No se pudo cargar el modelo:', error.message);
        state.model = null;
        return null;
      });
    return state.modelLoadPromise;
  }

  window.DrumsPositionalSampler = {
    load: loadModel,
    isReady: () => Boolean(state.model),
    generateTrack,
    generatePattern,
    generatePatternWithVelocities,
    pickDrummerBasePattern,
    getModel: () => state.model,
    getSupportedGenres: () => state.model ? Object.keys(state.model.byGenre) : []
  };

  window.pickDrummerBasePattern = pickDrummerBasePattern;

  // Activo por defecto. Opt-out explicito con SYMBOLIC_SAMPLERS_ENABLED = false.
  if (window.SYMBOLIC_SAMPLERS_ENABLED !== false) {
    window.scheduleModelLoad(loadModel); // perf móvil: diferido a primer gesto
  } else if (window.SYMBOLIC_SAMPLERS_ENABLED === false) {
    console.log('[DrumsPositionalSampler] Desactivado por flag.');
  }
})();

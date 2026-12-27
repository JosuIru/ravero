/**
 * ============================================================================
 * AUTO DJ VARIATION SYSTEM
 * Sistema de variación y evolución automática de patrones
 * ============================================================================
 */

(function() {
  'use strict';

  // Referencias a funciones globales
  const safeCall = window.safeCall || ((fn, ...args) => typeof fn === "function" ? fn(...args) : undefined);

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): la variación y la evolución en vivo tiraban 66 veces de
  // Math.random — qué paso del charles se enciende, qué nota del clip muta, cuánto se mueve el filtro —, así
  // que la canción del enlace ?n= derivaba distinto cada vez. El dado se resiembra en cada entrada con
  // (género, canción, compás en la canción, puerta) y dentro de una llamada es una secuencia fija: misma
  // canción, misma deriva. Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDeVariacion = Math.random;
  function resembrarVariacion(puerta) {
    const estado = window.state || {};
    if (window.AZAR_SEMBRADO === false || !window.Semillas) { azarDeVariacion = Math.random; return; }
    const compasEnCancion = Math.max(0, Math.round(Number(estado.autoComposerBarEnCancion) || 0));
    azarDeVariacion = window.Semillas.azar(String(estado.autoComposerGenre || 'auto'),
      Number(estado.autoComposerSongCounter) || 0, `${puerta}:${compasEnCancion}${window.Semillas.salDeLaSesion()}`);
  }

  // Batch UI refresh: coalesce las 3 actualizaciones de clip en un único RAF tick.
  // Evita disparar layout thrashing cuando ocurren múltiples cambios en el mismo frame.
  let _clipRefreshScheduled = false;
  function scheduleClipRefresh() {
    if (_clipRefreshScheduled) return;
    _clipRefreshScheduled = true;
    const run = () => {
      _clipRefreshScheduled = false;
      safeCall(window.updateClipStatus);
      safeCall(window.refreshClipButtons);
      safeCall(window.requestStepGridVisualRefresh);
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(run);
    } else {
      setTimeout(run, 16);
    }
  }

  function randomChoice(list, fallback = null) {
    return Array.isArray(list) && list.length
      ? list[Math.floor(azarDeVariacion() * list.length)]
      : fallback;
  }

  /**
   * Selección de grado de escala con peso musical: tonos estables (raíz, quinta,
   * tercera, cuarta) más probables que extensiones. Con energy alta las
   * extensiones (7ma, 9na) ganan peso. Evita que las mutaciones sean caos atonal.
   * scale: array de semitonos desde la raíz [0, 2, 4, 5, 7, 9, 11, 12] típico.
   */
  function pickWeightedScaleStep(scale, energy = 0.5) {
    if (!Array.isArray(scale) || scale.length === 0) return 0;
    const weights = scale.map((s) => {
      if (s === 0 || s === 7 || s === 12) return 2.0;   // raíz, quinta, octava
      if (s === 3 || s === 4) return 1.6;               // tercera (menor/mayor)
      if (s === 5 || s === 9) return 1.3;               // cuarta, sexta
      return 0.7 + energy * 0.7;                        // 2, 6, 10, 11, 1, etc.
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = azarDeVariacion() * total;
    for (let i = 0; i < scale.length; i++) {
      r -= weights[i];
      if (r <= 0) return scale[i];
    }
    return scale[0];
  }

  /**
   * Rol del bar dentro de una sección de 8 bars: crea un arco musical.
   * establish (0) → develop (1-2) → climax (3) → rest (4) → tension (5-6) → resolve (7)
   */
  function getBarRole(barInSection) {
    const idx = ((Number(barInSection) || 0) % 8);
    if (idx === 0) return { role: 'establish', intensityMul: 0.35, allowSilence: false, fillBoost: 0 };
    if (idx === 1) return { role: 'develop',  intensityMul: 0.6,  allowSilence: false, fillBoost: 0 };
    if (idx === 2) return { role: 'develop',  intensityMul: 0.75, allowSilence: false, fillBoost: 0.1 };
    if (idx === 3) return { role: 'climax',   intensityMul: 1.15, allowSilence: false, fillBoost: 0.35 };
    if (idx === 4) return { role: 'rest',     intensityMul: 0.5,  allowSilence: true,  fillBoost: 0 };
    if (idx === 5) return { role: 'tension',  intensityMul: 0.9,  allowSilence: false, fillBoost: 0.1 };
    if (idx === 6) return { role: 'tension',  intensityMul: 1.05, allowSilence: false, fillBoost: 0.2 };
    return { role: 'resolve',                 intensityMul: 0.7,  allowSilence: false, fillBoost: 0.4 };
  }

  /**
   * Obtiene parámetros industriales del perfil de género
   * @param {string} genre - Nombre del género
   * @returns {Object} Parámetros industriales
   */
  function getIndustrialParams(genre) {
    const profiles = window.AUTO_COMPOSER_GENRE_PROFILES || {};
    const melodyProfiles = window.AUTO_COMPOSER_MELODY_PROFILES || {};
    const profile = profiles[genre] || {};
    const melodyProfile = melodyProfiles[genre] || {};

    return {
      mechanicalFeel: profile.mechanicalFeel || 0,
      harshness: profile.harshness || 0,
      distortion: profile.distortion || 0,
      useIndustrialDrums: profile.useIndustrialDrums || false,
      metallicTexture: profile.metallicTexture || 0,
      noiseLevel: profile.noiseLevel || 0,
      repetitivePatterns: profile.repetitivePatterns || false,
      rawProduction: profile.rawProduction || false,
      chromaticChance: melodyProfile.chromaticChance || 0,
      accentPattern: melodyProfile.accentPattern || "normal",
      repeatChance: melodyProfile.repeatChance || 0.3,
    };
  }

  /**
   * Verifica si un género tiene características industriales
   */
  function isIndustrialLikeGenre(genre) {
    const params = getIndustrialParams(genre);
    return params.mechanicalFeel > 0.4 || params.useIndustrialDrums || params.harshness > 0.3;
  }

  function evolveClipNotes(depth, evolveSpeed) {
    const state = window.state || {};
    const clipNotes = Array.isArray(state.clipNotes) ? state.clipNotes : null;
    if (!clipNotes || clipNotes.length === 0) return 0;

    // GATING ESTRUCTURAL: si el phrasePlan esta activo, la mutacion de notas
    // estructurales se bloquea; pero el hook injection y band composition siguen
    // operando (son ornamentales / responsables del riff por genero).
    const _structuralLock = typeof window.isPhrasePlanStructurallyLocked === 'function'
      && window.isPhrasePlanStructurallyLocked('lead');
    // La firma del buffer VIVO (autoria-melodica.js). Con la marca pegajosa de antes, este
    // preserveStructuredLead se quedaba en true el resto de la sesión y la melodía no variaba
    // nunca aunque el lead lo estuviera escribiendo el motivo o el random-walk legacy.
    const structuredLeadSource = (window.FIRMA_MELODICA_CADUCA !== false && window.AutoriaMelodica)
      ? window.AutoriaMelodica.esEstructural()
      : state.clipNotesSource === 'phrase-renderer';
    const preserveStructuredLead = _structuralLock || structuredLeadSource;

    const genre = String(state.autoComposerGenre || "mixed").toLowerCase();
    const isBandGenreActive = typeof window.isBandGenre === "function" && window.isBandGenre(genre);

    // Para géneros de banda, usar riffs y acordes del BandComposer
    if (isBandGenreActive && typeof window.applyBandComposition === "function") {
      return evolveBandClipNotes(depth, evolveSpeed, clipNotes, genre);
    }

    // Obtener parámetros industriales del género
    const industrialParams = getIndustrialParams(genre);
    const isIndustrial = isIndustrialLikeGenre(genre);

    // Comportamiento estándar para otros géneros
    const activeSteps = [];
    for (let i = 0; i < clipNotes.length; i += 1) {
      const note = clipNotes[i];
      if (note && Number.isFinite(Number(note.midi))) activeSteps.push(i);
    }
    if (!activeSteps.length) return 0;

    // Géneros industriales: menos mutaciones pero más repetición
    const mutateCountBase = isIndustrial
      ? Math.max(1, Math.min(4, Math.round(1 + depth * 3)))
      : Math.max(1, Math.min(6, Math.round(1 + depth * 5)));
    const mutateCount = mutateCountBase;

    // Offsets de escala: cromáticos para industrial, melódicos para otros
    const scaleOffsets = isIndustrial && industrialParams.chromaticChance > 0.1
      ? [-1, 0, 1, 2, -2, 5, 7, 12, -12]  // Más cromático y octavas
      : [-7, -5, -3, -2, 2, 3, 5, 7, 12];
    let changes = 0;

    // Skipea mutacion local cuando el phrasePlan gobierna la linea estructural.
    // El hook injection al final de la funcion sigue corriendo (adorno).
    const skipStructuralMutation = preserveStructuredLead;

    for (let i = 0; !skipStructuralMutation && i < mutateCount; i += 1) {
      const targetStep = randomChoice(activeSteps, 0);
      const current = clipNotes[targetStep];
      if (!current || !Number.isFinite(Number(current.midi))) continue;

      const modeRoll = azarDeVariacion();

      // Industrial: menos silencios, más repetición
      const silenceChance = isIndustrial ? 0.08 * depth : 0.18 * depth;
      if (modeRoll < silenceChance) {
        clipNotes[targetStep] = null;
        changes += 1;
        continue;
      }

      // Industrial: mayor probabilidad de repetir la misma nota
      const shouldRepeat = isIndustrial && azarDeVariacion() < industrialParams.repeatChance;
      const offsetChoice = shouldRepeat ? 0 : randomChoice(scaleOffsets, 0);

      // Añadir notas cromáticas disonantes para industrial
      const chromaticOffset = (isIndustrial && azarDeVariacion() < industrialParams.chromaticChance)
        ? randomChoice([-1, 1, 6], 0)  // Semitono o tritono
        : 0;

      const nextMidi = Math.max(
        24,
        Math.min(96, Math.round(Number(current.midi) + offsetChoice + chromaticOffset))
      );

      // Industrial: duraciones más uniformes (mecánicas)
      const durationVariance = isIndustrial
        ? (0.95 + azarDeVariacion() * 0.1)  // Casi sin variación
        : (0.8 + azarDeVariacion() * (0.45 + depth * 0.4));
      const nextDuration = Math.max(
        0.25,
        Math.min(2.4, Number(current.duration || 1) * durationVariance)
      );

      // Industrial: velocidades más uniformes con acentos mecánicos
      let nextVelocity;
      if (isIndustrial && industrialParams.accentPattern === "mechanical") {
        // Acentos en tiempos fuertes (0, 4, 8, 12)
        const isMechanicalAccent = targetStep % 4 === 0;
        nextVelocity = isMechanicalAccent
          ? Math.max(0.85, Math.min(1.1, 0.9 + industrialParams.harshness * 0.2))
          : Math.max(0.5, Math.min(0.85, 0.7 + azarDeVariacion() * 0.15));
      } else {
        nextVelocity = Math.max(
          0.2,
          Math.min(1.2, Number(current.velocity || 1) * (0.86 + azarDeVariacion() * 0.32))
        );
      }

      clipNotes[targetStep] = {
        ...current,
        midi: nextMidi,
        velocity: nextVelocity,
        duration: nextDuration,
      };
      changes += 1;
    }

    // Industrial: menos fills aleatorios, más patrón establecido
    const fillChanceBase = isIndustrial
      ? 0.06 + depth * 0.12  // Menos fills
      : 0.12 + depth * 0.28 + evolveSpeed * 0.15;
    const fillChance = fillChanceBase;

    const availableSteps = clipNotes
      .map((note, idx) => note ? null : idx)
      .filter((idx) => Number.isInteger(idx));
    if (!skipStructuralMutation && availableSteps.length && azarDeVariacion() < fillChance) {
      const sourceStep = randomChoice(activeSteps, null);
      const fillStep = randomChoice(availableSteps, null);
      const source = sourceStep === null ? null : clipNotes[sourceStep];
      if (fillStep !== null && source && Number.isFinite(Number(source.midi))) {
        // Industrial: fills más repetitivos (misma nota u octava)
        const fillOffsets = isIndustrial
          ? [-12, 0, 0, 0, 12]  // Principalmente misma nota u octavas
          : [-12, -7, -5, 0, 5, 7, 12];
        clipNotes[fillStep] = {
          midi: Math.max(24, Math.min(96, Number(source.midi) + randomChoice(fillOffsets, 0))),
          velocity: Math.max(0.25, Math.min(1, (Number(source.velocity) || 0.85) * 0.92)),
          duration: Math.max(0.3, Math.min(1.6, Number(source.duration || 1) * (isIndustrial ? 0.9 : 0.72))),
        };
        changes += 1;
      }
    }

    // Hook injection para géneros no-banda: usa phase macro y phraseRoot
    if (!preserveStructuredLead
        && typeof window.shouldInjectAutoDjHook === 'function' &&
        typeof window.injectAutoDjHook === 'function') {
      const phase = String(state.autoComposerMacroPhase || '').toLowerCase();
      const sectionInfoFake = { section: phase }; // Para géneros EDM, la sección = la fase macro
      if (window.shouldInjectAutoDjHook(sectionInfoFake, phase)) {
        const phraseRoot = Number(state.autoComposerPhraseRoot) || 48;
        const keyShift = Number(state.autoComposerKeyShift) || 0;
        const baseRoot = phraseRoot + keyShift;
        const isHighEnergy = ['peak', 'final', 'drop'].includes(phase);
        const blend = isHighEnergy ? 0.8 : 0.55;
        const velocityBoost = isHighEnergy ? 1.05 : 0.95;
        const injected = window.injectAutoDjHook(clipNotes, baseRoot, { blend, velocityBoost });
        if (injected > 0) changes += injected;
      }
    }

    if (changes > 0) {
      state.clipEnabled = true;
      scheduleClipRefresh();
    }
    return changes;
  }

  /**
   * Evolución de notas específica para géneros de banda
   * Usa riffs y acordes del BandComposer con variaciones expresivas
   */
  function evolveBandClipNotes(depth, evolveSpeed, clipNotes, genre) {
    const state = window.state || {};
    let changes = 0;

    // Obtener datos del BandComposer
    const bandResult = window.applyBandComposition();
    if (!bandResult) return 0;

    const { chordRoot, chordOffset, riff, sectionInfo, section, energy } = bandResult;
    const baseRoot = chordRoot || 48;
    const barInSection = sectionInfo?.barInSection || 0;

    // Escalas para variaciones melódicas por género
    const scaleIntervals = {
      rock: [0, 2, 3, 5, 7, 10, 12],      // Blues/pentatónica menor
      punk: [0, 2, 5, 7, 12],              // Power chord intervals
      reggae: [0, 2, 4, 5, 7, 9, 11, 12],  // Mayor
      ska: [0, 2, 4, 5, 7, 9, 11, 12],     // Mayor
      metal: [0, 1, 3, 5, 6, 8, 10, 12],   // Frigia/diminuida
    };
    const scale = scaleIntervals[genre] || scaleIntervals.rock;

    // Arco musical por bar dentro de la sección (8-bar loop clásico).
    // Cada bar tiene un rol (establish/develop/climax/rest/tension/resolve)
    // que modula la intensidad de mutaciones y fills.
    const barRole = getBarRole(barInSection);

    // Probabilidad de variación aumenta con la energía, pero multiplicada por
    // el rol del bar — bars de "rest" (4) y "establish" (0) tienen menos cambio
    // que "climax" (3) o "tension" (5-7). Esto crea arco musical perceptible.
    const baseIntensity = 0.3 + (energy * 0.4) + (barInSection * 0.05);
    // FIX 2026-08-17: `depth` y `evolveSpeed` (los dos mandos de intensidad que el
    // caller pasa) se ignoraban — la evolución de banda era insensible a ellos.
    // Factor neutro (=1.0) en los valores por defecto (depth 0.4, evolveSpeed 0.5),
    // para no cambiar el sonido actual salvo cuando alguien mueve los mandos.
    const mandoEvolucion = (0.6 + (Number(depth) || 0.4)) * (0.5 + (Number(evolveSpeed) || 0.5));
    const variationIntensity = baseIntensity * barRole.intensityMul * mandoEvolucion;

    // En el primer compás de una sección nueva, establecer el riff base
    if (sectionInfo?.isFirstBarOfSection && Array.isArray(riff)) {
      // Dinámica intra-bar: acentos en beats 1 y 3, ligero decay hacia el final
      // para evitar sensación plana. 16 steps → 4 beats de 4 steps cada uno.
      // Multiplicador: beat 1 = 1.0, beat 2 = 0.92, beat 3 = 0.98, beat 4 = 0.88
      const beatAccents = [1.0, 0.92, 0.98, 0.88];
      // Swing global: push del segundo/cuarto 8th note de cada beat.
      // Valor = fracción del stepDur (0-0.3). Se aplica en steps impares dentro del beat.
      const genreSwing = {
        rock: 0.0, punk: 0.0, metal: 0.0, grunge: 0.03,
        funkrock: 0.14, blues: 0.18, reggae: 0.12, ska: 0.07,
        // JAZZ: swing FUERTE (feel de tresillo, la corchea larga-corta) — antes jazz no
        // estaba en la lista → swing 0.05 (casi recto) → "no suena a jazz". También bossa,
        // funk y latin con su swing/feel propio.
        jazz: 0.34, bossanova: 0.14, funk: 0.16, latin: 0.10, lofi: 0.26,
        afrobeats: 0.12, soul: 0.10, country: 0.08,
        // OJO antes de añadir géneros aquí: esta tabla SOLO actúa sobre los de BAND_GENRES
        // (band-composer.js), que es quien llama a evolveBandClipNotes. Añadir gypsyswing o
        // celtic aquí no hace nada — no son "band" — y su swing ya viene por la vía buena:
        // `swing:` del perfil de tono → state.swing → shared-accent-grid.
      };
      const swingAmount = genreSwing[genre] ?? 0.05;
      for (let step = 0; step < Math.min(16, riff.length); step++) {
        const riffNote = riff[step];
        if (riffNote === null) {
          clipNotes[step] = null;
        } else {
          const offset = typeof riffNote === "object" ? (riffNote.offset || 0) : riffNote;
          const velocity = typeof riffNote === "object" ? (riffNote.velocity || 0.85) : 0.85;
          const beatIdx = Math.floor(step / 4);
          const stepInBeat = step % 4;
          // Acento en primer step del beat, decay suave dentro del beat
          const accentMul = beatAccents[beatIdx] || 1.0;
          const intraBeatMul = stepInBeat === 0 ? 1.02 : (1.0 - stepInBeat * 0.025);
          const dynamicVelocity = velocity * accentMul * intraBeatMul;
          // Swing: steps 2 y 4 dentro de cada beat se retrasan (shuffle feel)
          const swingOffset = (stepInBeat === 2 ? swingAmount : 0)
                           + (stepInBeat === 3 ? swingAmount * 0.45 : 0);
          // Duración en "steps": necesita ≥2.4 para superar el clamp min del scheduler
          // (0.3s) y sonar distinto de las otras notas. Lead/chorus = legato largo.
          const isLegatoSec = ['chorus', 'solo', 'bridge', 'final'].includes(section);
          const durBase = isLegatoSec ? 2.5 : 2.1;
          clipNotes[step] = {
            midi: Math.max(36, Math.min(84, baseRoot + offset)),
            velocity: Math.max(0.4, Math.min(1.05, dynamicVelocity)),
            duration: durBase + azarDeVariacion() * 1.2,
            offset: swingOffset,
          };
          changes++;
        }
      }
    } else {
      // PROTEGER el riff famoso de bandas: cuando estamos en género banda
      // (rock, metal, reggae, etc.) el riff YA ES el gancho icónico (el riff de
      // cuartas paralelas, el de una sola cuerda, etc.). Aplicar hook+call-response encima
      // destruye el riff. Detectamos este caso y reducimos ambos drásticamente.
      const isBandGenreActiveHere = typeof window.isBandGenre === 'function' && window.isBandGenre(genre);

      // Call-response: en bars pares (2, 4, 6, 8) de secciones de alta energía,
      // invertir los midis alrededor de un pivot (quinta del acorde) para crear
      // frases antecedente-consecuente. Se aplica ANTES de las variaciones.
      // En géneros banda con riff icónico, limitamos a inversión PARCIAL (50%).
      const highEnergyResponseSections = new Set(['chorus', 'solo', 'bridge', 'final']);
      const inResponseSection = highEnergyResponseSections.has(section);
      const isResponseBar = barInSection > 0 && barInSection % 2 === 1; // bar 2, 4, 6, 8 (índice 1-based: 1,3,5,7)
      const firstBarOfPair = barInSection >= 2 && (barInSection - 1) % 2 === 0;
      if (inResponseSection && (isResponseBar || firstBarOfPair)) {
        // Pivot: quinta arriba del baseRoot (punto de reflejo musicalmente estable)
        const pivotMidi = baseRoot + 7;
        // En banda: invertir solo 50% de las notas al azar (deja el riff reconocible)
        const invertProbability = isBandGenreActiveHere ? 0.5 : 1.0;
        for (let step = 0; step < clipNotes.length; step++) {
          const n = clipNotes[step];
          if (!n || !Number.isFinite(Number(n.midi))) continue;
          if (isResponseBar && azarDeVariacion() < invertProbability) {
            // Invertir: reflejo alrededor del pivot
            const invertedMidi = pivotMidi - (n.midi - pivotMidi);
            clipNotes[step] = { ...n, midi: Math.max(36, Math.min(84, invertedMidi)) };
          }
          // En firstBarOfPair dejamos el riff tal cual — es el antecedente
        }
      }

      // Hook injection ANTES de variaciones random. En bandas reducimos blend
      // drásticamente para no pisar el riff icónico (0.25 vs 0.85).
      let hookInjectedEarly = 0;
      if (typeof window.shouldInjectAutoDjHook === 'function' &&
          typeof window.injectAutoDjHook === 'function') {
        const phase = String(state.autoComposerMacroPhase || '').toLowerCase();
        if (window.shouldInjectAutoDjHook(sectionInfo, phase)) {
          const isHighEnergy = ['chorus', 'peak', 'final', 'drop', 'solo'].includes(section);
          // Blend ajustado según si es banda (riff famoso protegido) o no (hook más presente)
          let blend;
          if (isBandGenreActiveHere) {
            blend = isHighEnergy ? 0.30 : 0.18;
          } else {
            blend = isHighEnergy ? 0.85 : 0.6;
          }
          const velocityBoost = isHighEnergy ? 1.08 : 1.0;
          hookInjectedEarly = window.injectAutoDjHook(clipNotes, baseRoot, { blend, velocityBoost }) || 0;
          if (hookInjectedEarly > 0) changes += hookInjectedEarly;
        }
      }

      // En compases siguientes, aplicar variaciones expresivas.
      // Si el hook se inyectó, reducimos el conteo para no destruir la firma melódica.
      const hookActive = hookInjectedEarly > 0;
      // En bandas reducimos también las mutaciones random para preservar el riff
      const variationCount = isBandGenreActiveHere
        ? Math.max(1, Math.floor(1 + variationIntensity * 2))
        : (hookActive
            ? Math.max(2, Math.floor(2 + variationIntensity * 3))
            : Math.max(3, Math.floor(4 + variationIntensity * 6)));

      for (let v = 0; v < variationCount; v++) {
        const step = Math.floor(azarDeVariacion() * 16);
        const current = clipNotes[step];
        const roll = azarDeVariacion();

        if (current && Number.isFinite(Number(current.midi))) {
          // 40% - Variación de octava
          if (roll < 0.4 * variationIntensity) {
            const octaveShift = randomChoice([-12, 12], 0);
            const newMidi = current.midi + octaveShift;
            if (newMidi >= 36 && newMidi <= 84) {
              clipNotes[step] = {
                ...current,
                midi: newMidi,
                velocity: current.velocity * (0.85 + azarDeVariacion() * 0.3),
              };
              changes++;
            }
          }
          // 30% - Nota de paso/ornamento con selección biased (raíz/quinta probables)
          else if (roll < 0.7 * variationIntensity) {
            const scaleStep = pickWeightedScaleStep(scale, energy);
            clipNotes[step] = {
              ...current,
              midi: Math.max(36, Math.min(84, baseRoot + scaleStep)),
              velocity: current.velocity * (0.7 + azarDeVariacion() * 0.4),
              // Ornamento: 1.5-2.5 (sub-clamp → suena marcado pero no sostenido)
              duration: 1.5 + azarDeVariacion() * 1.0,
            };
            changes++;
          }
          // 20% - Cambio de velocidad dramático
          else if (roll < 0.9 * variationIntensity) {
            const intensityMod = section === "chorus" ? 1.2 : 0.9;
            clipNotes[step] = {
              ...current,
              velocity: Math.max(0.3, Math.min(1.1, current.velocity * intensityMod * (0.7 + azarDeVariacion() * 0.6))),
            };
            changes++;
          }
          // 10% - Silenciar (crear espacio)
          else if (azarDeVariacion() < 0.15 && section !== "chorus") {
            clipNotes[step] = null;
            changes++;
          }
        } else if (azarDeVariacion() < variationIntensity * 0.6) {
          // Añadir nota nueva en paso vacío con selección biased
          const scaleStep = pickWeightedScaleStep(scale, energy);
          const isAccent = step % 4 === 0;
          clipNotes[step] = {
            midi: Math.max(36, Math.min(84, baseRoot + scaleStep)),
            velocity: isAccent ? (0.75 + azarDeVariacion() * 0.25) : (0.5 + azarDeVariacion() * 0.3),
            // Nota de paso: intermedia entre staccato y legato
            duration: 1.8 + azarDeVariacion() * 0.8,
          };
          changes++;
        }
      }

      // Fills: al final de frase (bar 3/7 de 8) + boost según rol del bar.
      // En bar 7 (resolve) siempre hay fill. En bar 6 (tension) hay 50% más probabilidad.
      const isPhraseEnd = barInSection > 0 && barInSection % 4 === 3;
      const fillProb = (isPhraseEnd ? 0.7 : 0) + barRole.fillBoost;
      if (azarDeVariacion() < fillProb) {
        const fillSteps = [12, 13, 14, 15];
        for (const step of fillSteps) {
          if (azarDeVariacion() < 0.6) {
            const scaleStep = pickWeightedScaleStep(scale, energy);
            clipNotes[step] = {
              midi: Math.max(36, Math.min(84, baseRoot + scaleStep + (azarDeVariacion() < 0.3 ? 12 : 0))),
              velocity: 0.7 + azarDeVariacion() * 0.3,
              duration: 0.25 + azarDeVariacion() * 0.25,
            };
            changes++;
          }
        }
      }

      // E4: Micro-fill aleatorio intra-bar (1-2 notas) para romper predecibilidad.
      // Ocurre con prob=0.25 + variationIntensity*0.2, independiente del phrase end.
      if (azarDeVariacion() < 0.25 + variationIntensity * 0.2) {
        // Evitar downbeats (0, 4, 8, 12) que son puntos de anclaje
        const microCandidates = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14];
        const microStep = microCandidates[Math.floor(azarDeVariacion() * microCandidates.length)];
        if (!clipNotes[microStep]) {
          const scaleStep = pickWeightedScaleStep(scale, energy);
          clipNotes[microStep] = {
            midi: Math.max(36, Math.min(84, baseRoot + scaleStep)),
            velocity: 0.5 + azarDeVariacion() * 0.25,
            duration: 0.8 + azarDeVariacion() * 0.7,
          };
          changes++;
        }
      }
    }

    // En bar 1 de sección (rama if anterior) el riff base es el ancla;
    // añadimos hook aquí para que refuerce la firma melódica incluso en bar 1.
    if (sectionInfo?.isFirstBarOfSection &&
        typeof window.shouldInjectAutoDjHook === 'function' &&
        typeof window.injectAutoDjHook === 'function') {
      const phase = String(state.autoComposerMacroPhase || '').toLowerCase();
      if (window.shouldInjectAutoDjHook(sectionInfo, phase)) {
        const isHighEnergy = ['chorus', 'peak', 'final', 'drop', 'solo'].includes(section);
        // En bar 1 el blend es menor para no enterrar el riff memorable del género
        const blend = isHighEnergy ? 0.55 : 0.35;
        const velocityBoost = isHighEnergy ? 1.05 : 0.95;
        const injected = window.injectAutoDjHook(clipNotes, baseRoot, { blend, velocityBoost });
        if (injected > 0) changes += injected;
      }
    }

    if (changes > 0) {
      state.clipEnabled = true;
      scheduleClipRefresh();
    }

    return changes;
  }

  function evolvePhraseRoot(depth) {
    const state = window.state || {};
    // GATING ESTRUCTURAL: si hay un phrasePlan activo, no cambiamos la raiz
    // porque el plan ya gobierna la progresion de toda la frase. Solo permitimos
    // el jump cuando el plan no esta activo o ha expirado.
    if (typeof window.isPhrasePlanStructurallyLocked === 'function'
        && window.isPhrasePlanStructurallyLocked('lead')) {
      return false;
    }
    // FIX: en generos de banda, el root debe ser estable durante la cancion
    // para que las progresiones canonicas I-V-vi-IV se oigan como tales.
    // Antes, evolvePhraseRoot hacia jumps de quinta/cuarta cada 3-4 bars
    // → progresion trasladada constantemente → sensacion de "caos armonico".
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();
    if (REAL_BAND_GENRES.has(state.autoComposerGenre)) return false;
    // Goa vive en UNA tónica: ver «GOA NO VIAJA» en tonal-plan.js (medido: Do→Sib en la intro, por aquí).
    if (state.autoComposerGenre === 'goa' && window.GOA_TONICA_FIJA !== false) return false;
    // …Y NINGÚN GÉNERO DE CLUB DERIVA POR AQUÍ (2026-11-10, barrido de la caché del arnés: techno, trance, acid,
    // deephouse, psytrance, edm, dnb… con siete compases de intro en un tono y el resto de la canción en otro; con el
    // freno contando desde la canción, el salto solo se iba al compás 15). Un tema de club vive en su tónica: el bajo es
    // un pedal sobre ella y el viaje es de timbre y de filtro. La modulación que sí es suya —la del segundo pico de
    // house y trance— la decide el plan tonal (tonal-plan.js), no este dado.
    if (typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(state.autoComposerGenre)) return false;
    // FRENO DE MODULACIÓN (2026-08-02): mismo mínimo que la vía de novelty de
    // apply-instrument-layer — la tónica saltaba más rápido de lo que la ventana
    // de clips se reconcilia (6/tick) y en sesión larga siempre había capas en
    // tónicas distintas (medido: bajo fuera del acorde 33-64% de compases).
    const minCompasesEntreJumps = Number.isFinite(Number(window.ROOT_CHANGE_MIN_BARS))
      ? Math.max(0, Number(window.ROOT_CHANGE_MIN_BARS)) : 16;
    if (Number(state.autoComposerBarsSinceRootChange || 0) < minCompasesEntreJumps) return false;
    // Con plan tonal (tonal-plan.js) la casa no deriva: el viaje lo decide el plan.
    if (typeof window.planTonalActivo === 'function' && window.planTonalActivo()) return false;
    if (window.AsiaIdioma?.tonicaQuieta?.() === true) return false;   // Asia 🏯 (11-09): la pieza no modula
    const currentRoot = Number(state.autoComposerPhraseRoot);
    if (!Number.isFinite(currentRoot)) return false;
    // El TAMAÑO del salto sigue a `depth` (2026-08-17: se recibía y solo lo usaba el
    // caller para decidir SI entrar, no CUÁNTO saltar). Con poca profundidad la
    // tónica se mueve por segundas (movimiento vecino); con mucha, quintas/cuartas.
    const profundidad = Math.max(0, Math.min(1, Number(depth) || 0.4));
    const saltosPosibles = profundidad < 0.35
      ? [-2, 2]
      : (profundidad < 0.6 ? [-5, -2, 2, 5] : [-7, -5, -2, 2, 5, 7]);
    const jump = randomChoice(saltosPosibles, 0);
    const nextRoot = Math.max(28, Math.min(72, Math.round(currentRoot + jump)));
    if (nextRoot === currentRoot) return false;
    // LA TONALIDAD CAMBIA AL ABRIR LA FRASE, NO EN SU ÚLTIMO COMPÁS (2026-11-10, medido en ambient: Fa dórico quince
    // compases, Mi♭ en el 15 —el último de la intro— y Si♭ en el 31, el último del groove). La evolución corre en el
    // compás que CIERRA cada frase de ocho (medido: 7, 15, 31, 55, 63) y el salto sonaba ya en ese compás: la sección
    // terminaba en el tono de la siguiente. Aquí solo se decide; lo aplica el compás siguiente (aplicarTonicaAplazada).
    state.__tonicaAplazada = { raiz: nextRoot, cancion: Number(state.autoComposerSongCounter) || 0 };
    state.autoComposerBarsSinceRootChange = 0;   // el freno cuenta desde la decisión: no se decide otra encima
    return true;
  }

  // Aplica, al empezar un compás, el salto de tónica que evolvePhraseRoot decidió en el compás anterior.
  // Si entre medias cambió la canción, el salto era de la otra y se tira.
  function aplicarTonicaAplazada() {
    const state = window.state || {};
    const aplazada = state.__tonicaAplazada;
    if (!aplazada) return false;
    state.__tonicaAplazada = null;
    if (aplazada.cancion !== (Number(state.autoComposerSongCounter) || 0) || !Number.isFinite(Number(aplazada.raiz))) return false;
    state.autoComposerPhraseRoot = aplazada.raiz;
    state.autoComposerMacroTargetRoot = aplazada.raiz;
    state.autoComposerLastMidi = aplazada.raiz;
    state.autoComposerPhraseBarsLeft = 0;
    state.autoComposerBarsSinceRootChange = 0;
    return true;
  }

  function maybeQueueGenreTransition(depth, evolveSpeed) {
    const state = window.state || {};
    if (state.autoComposerGenreManualLock) return false;
    // FIX "banda de locos": en generos de banda, NO cambiar de genero
    // automaticamente. Rock/pop/metal implican una cancion, no un DJ set.
    // Antes cambiaba cada ~6 bars (rock → ska → house en 30s) haciendo
    // imposible oir una cancion completa.
    const REAL_BAND_GENRES = window.AUTO_COMPOSER_REAL_BAND_GENRES || new Set();
    if (REAL_BAND_GENRES.has(state.autoComposerGenre)) return false;
    // LA ROTACIÓN ES DE LA FRONTERA DE CANCIÓN (2026-09-18, el usuario: "el aleatorio cambia de
    // género de forma extraña, como a mitad de canción a veces"). Y era literal: esta función tira
    // un dado CADA COMPÁS (4-30 %) con solo 32 compases de espera, así que encolaba el cambio donde
    // cayera — medido con una sonda de rotación: compás 63/96 y 95/96 de la canción. Es código
    // anterior al reloj unificado; desde entonces run-bar.js rota en la frontera de canción con los
    // mismos guards, así que aquí había DOS autoridades encolando lo mismo en relojes distintos y
    // ganaba la que tirase antes. Cuando el reloj unificado está activo —el caso normal— la rotación
    // es suya.
    const relojUnificadoRota = typeof window.rerollAutoComposerSongVariation === 'function';
    if (relojUnificadoRota) return false;
    // Para generos electronicos: requerir minimo 32 bars desde el ultimo
    // cambio antes de considerar uno nuevo. Antes brincaba cada 6 bars.
    const barsSinceChange = Number(state.autoComposerBarsSinceGenreChange) || 0;
    if (barsSinceChange < 32) return false;
    if (azarDeVariacion() >= (0.04 + depth * 0.14 + evolveSpeed * 0.12)) return false;
    if (typeof window.pickNextAutoComposerGenre !== "function") return false;
    const nextGenre = window.pickNextAutoComposerGenre(state.autoComposerGenre);
    if (!nextGenre || nextGenre === state.autoComposerGenre) return false;
    state.autoComposerPendingGenre = nextGenre;
    // Empezar a DESCARGAR sus bancos ya: desde aquí hasta que el cambio se aplique en la
    // frontera de frase hay compases de margen, y sin usarlos el género entrante nace mudo
    // mientras llegan sus samples (medido: 717 descargas después del cambio).
    if (typeof window.precargarBancosDelGeneroPendiente === "function") {
      window.precargarBancosDelGeneroPendiente(nextGenre);
    }
    // Rotación AUTOMÁTICA: sin tope de espera (a diferencia del select manual).
    state.autoComposerPendingGenreManual = false;
    state.autoComposerBarsSinceGenreChange = 0;
    safeCall(window.refreshAutoComposerStatus, `evolucionando a ${nextGenre}`);
    return true;
  }

  // ============================================
  // APPLY AUTO COMPOSER VARIATION
  // Aplica variaciones sutiles a patrones para evitar monotonía
  // ============================================

  function applyAutoComposerVariation(variationRate = 0.45) {
    const state = window.state || {};
    resembrarVariacion('variacion');

    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && window.patternsExplicitlyCleared) {
      window.patternsExplicitlyCleared = false;
    }

    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no variar
    if (window.patternsExplicitlyCleared && !state.autoComposerEnabled) return;

    const genre = String(state.autoComposerGenre || "mixed").toLowerCase();
    const industrialParams = getIndustrialParams(genre);
    const isIndustrial = isIndustrialLikeGenre(genre);

    const intensity = safeCall(window.clamp, variationRate, 0.1, 0.8) || Math.max(0.1, Math.min(0.8, variationRate));

    // Industrial: patrones de hihat más rígidos y mecánicos.
    // Y NUNCA sobre un género sin charles (2026-09-07, medieval: este bloque le ponía
    // semicorcheas al pandero — fila del género a cero, ver generoSinPista).
    const generoSinCharles = typeof window.generoSinPista === 'function' && window.generoSinPista('hihat');
    if (!generoSinCharles && !state.lockedTracks?.has("hihat") && azarDeVariacion() < intensity) {
      const hihatPattern = state.patterns?.hihat;
      if (hihatPattern) {
        if (isIndustrial && industrialParams.mechanicalFeel > 0.5) {
          // Patrón mecánico: cada 2 o 4 pasos consistentemente
          const mechanicalInterval = azarDeVariacion() < 0.5 ? 2 : 4;
          for (let i = 0; i < 16; i++) {
            hihatPattern[i] = (i % mechanicalInterval === 0);
          }
          // Añadir ruido metálico ocasional para industrial
          if (industrialParams.metallicTexture > 0.3 && azarDeVariacion() < industrialParams.metallicTexture) {
            const noiseStep = Math.floor(azarDeVariacion() * 16);
            if (!hihatPattern[noiseStep]) hihatPattern[noiseStep] = true;
          }
        } else {
          // Comportamiento normal para otros géneros
          const variationCount = Math.floor(2 + intensity * 4);
          for (let v = 0; v < variationCount; v++) {
            const idx = Math.floor(azarDeVariacion() * 16);
            // Evitar downbeats importantes
            if (idx % 4 !== 0 || azarDeVariacion() < 0.3) {
              hihatPattern[idx] = azarDeVariacion() < 0.5;
            }
          }
        }
        safeCall(window.syncPatternToBank, "hihat");
      }
    }

    // Industrial: claps/snares más predecibles en 2 y 4
    if (!state.lockedTracks?.has("clap") && azarDeVariacion() < intensity * 0.6) {
      const clapPattern = state.patterns?.clap;
      if (clapPattern) {
        if (isIndustrial && industrialParams.mechanicalFeel > 0.5) {
          // Patrón mecánico: backbeat rígido
          for (let i = 0; i < 16; i++) {
            clapPattern[i] = (i === 4 || i === 12);  // 2 y 4 estrictos
          }
          // Ocasionalmente añadir golpe extra para harshness
          if (industrialParams.harshness > 0.4 && azarDeVariacion() < industrialParams.harshness * 0.5) {
            const extraHit = randomChoice([3, 7, 11, 15], 7);
            clapPattern[extraHit] = true;
          }
        } else {
          // La palma aleatoria a contratiempo solo donde el género YA tiene palmas (2026-09-07,
          // country: era una de las tres fuentes de palmas en un género que no las lleva).
          const generoSinPalmasVar = typeof window.generoSinPista === 'function' && window.generoSinPista('clap');
          // Ni donde la palmada ES el 2 y el 4 (2026-11-24, juez: psytrance full-on con la palmada en 4, 12 y 14 en el
          // 100 % de los compases: una vez puesto, el golpe a contratiempo se quedaba la canción entera, y en el pico se
          // sumaban más). Su carta: «bombo a negras, palmada en 2 y 4».
          const palmadaFijaEnDosYCuatro = /^psytrance$/.test(String(state.autoComposerGenre || '').toLowerCase());
          // Ni donde la palmada está callada entera (2026-12-07, juez: el taqsim árabe, sin percusión por su carta, recibía
          // palmas sueltas en el pico): la variación adorna la palmada que suena, no la estrena.
          const palmadaCallada = !clapPattern.some(Boolean);
          if (!generoSinPalmasVar && !palmadaFijaEnDosYCuatro && !palmadaCallada) {
            const idx = [2, 6, 10, 14][Math.floor(azarDeVariacion() * 4)]; // Offbeat positions
            clapPattern[idx] = azarDeVariacion() < 0.4;
          }
        }
        safeCall(window.syncPatternToBank, "clap");
      }
    }

    // Industrial: kick más pesado y predecible
    if (!state.lockedTracks?.has("kick") && azarDeVariacion() < intensity * 0.3) {
      const kickPattern = state.patterns?.kick;
      if (kickPattern) {
        if (isIndustrial && industrialParams.mechanicalFeel > 0.5) {
          // Patrón mecánico de kick: four-on-the-floor o cada 2
          const kickInterval = azarDeVariacion() < 0.7 ? 4 : 2;
          for (let i = 0; i < 16; i++) {
            kickPattern[i] = (i % kickInterval === 0);
          }
          // Añadir kick extra ocasional para agresividad
          if (industrialParams.harshness > 0.5 && azarDeVariacion() < 0.4) {
            const extraKick = randomChoice([3, 7, 11, 15], 7);
            kickPattern[extraKick] = true;
          }
        } else if ((typeof window.getActiveSongRecipe === "function" && window.getActiveSongRecipe() || {}).bomboANegras !== true) {
          // La cara que declara su bombo a negras no lleva bombos fantasma (11-20, asiandub steppers: X...X..XX...X...
          // en el 70 % de los compases; el fantasma se quedaba puesto hasta el siguiente cambio de sección).
          const ghostPositions = [3, 7, 11, 15]; // Weak positions
          const idx = ghostPositions[Math.floor(azarDeVariacion() * ghostPositions.length)];
          if (!kickPattern[idx] && azarDeVariacion() < 0.5) {
            kickPattern[idx] = true;
          }
        }
        safeCall(window.syncPatternToBank, "kick");
      }
    }

    // Industrial: swing mínimo o nulo (más mecánico)
    if (azarDeVariacion() < intensity * 0.4) {
      const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));
      if (isIndustrial && industrialParams.mechanicalFeel > 0.6) {
        // Reducir swing para sensación mecánica
        const targetSwing = 0.02 + (1 - industrialParams.mechanicalFeel) * 0.08;
        state.swing = clampFn(state.swing * 0.7 + targetSwing * 0.3, 0.02, 0.12);
      } else {
        // Los géneros de TRESILLO fuerte (jazz/gypsy/bossa/blues) cantan con swing 0.4-0.62; el
        // clamp genérico a 0.28 "enderezaba" su vaivén a rejilla recta a mitad de tema ("el jazz
        // arranca con tresillo y se pone cuadrado"). Techo/suelo altos para ellos = swing sostenido.
        const generoActual = String(state.autoComposerGenre || '').toLowerCase();
        const esSwingFuerte = generoActual === 'jazz' || generoActual === 'gypsyswing'
          || generoActual === 'blues';   // bossa NO: es de corcheas rectas, no de tresillo
        const swingDelta = (azarDeVariacion() - 0.5) * 0.06;
        // ANCLA AL SWING DEL GÉNERO (electrónicos, 07-29). El valor idiomático existe y es
        // bueno — tone.swing lo pone apply-genre-immediate:351 al entrar al género: house
        // 0.18 (shuffle de 16avo), techno 0.05, hardtechno 0.04, gabber 0.02, breakbeat
        // 0.22 — pero se escribía UNA SOLA VEZ y este paseo aleatorio lo alejaba compás a
        // compás sin memoria, dentro de un clamp genérico [0.02, 0.28] igual para todos.
        // A los pocos minutos el house podía estar recto y el gabber shuffleado: el swing
        // dejaba de ser la firma del género para ser ruido. Ahora ORBITA su objetivo — la
        // variación sigue viva, pero vuelve a casa.
        // Solo electrónicos: es donde está medido. Las otras familias tienen el mismo
        // drift y probablemente la misma cura, pero eso hay que escucharlo antes de tocarlo
        // (jazz/gypsy/blues, además, llevan su propio suelo alto afinado a oído — ver
        // arriba —, así que su rama se queda intacta).
        // El ancla es la de la CARA si la declara (2026-10-11, swingIdiomaticoDelGenero).
        const swingIdiomatico = Number((typeof window.swingIdiomaticoDelGenero === 'function')
          ? window.swingIdiomaticoDelGenero(generoActual)
          : ((window.AUTO_COMPOSER_TONE_PROFILES || {})[generoActual] || {}).swing);
        // + LOFI (2026-10-29, caras propias): el swing 55-62 % es su rasgo nº 1 y cada cara declara el suyo
        // (0,34-0,46); sin ancla el clamp genérico lo recortaba a 0,28 al primer paseo.
        // + CUALQUIER CARA QUE DECLARE SU SWING (2026-10-29, medido: el shuffle-duro de hardrock iba a 0,05-0,07, recto): si
        // la cara lo declara, ese número es su firma en cualquier género, no solo en los electrónicos.
        const recetaConSwing = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
        const caraDeclaraSwing = !!(recetaConSwing && Number.isFinite(Number(recetaConSwing.swing))
          && (!recetaConSwing.genre || String(recetaConSwing.genre).toLowerCase() === generoActual));
        // …y LA CARA MANDA TAMBIÉN EN LOS DE TRESILLO (2026-11-13, juez de caras: jazz:bossa declara corcheas rectas y el
        // suelo de 0,36 de jazz/gypsy/blues la volvía tresillo —swing 0,39, la carta pide ≤0,52 %—). El suelo alto es para
        // el jazz que no dice nada; la cara que declara su swing lo orbita.
        const anclar = Number.isFinite(swingIdiomatico)
          && (caraDeclaraSwing || (!esSwingFuerte
            && ((typeof window.isElectronicGenre === 'function' && window.isElectronicGenre(generoActual)) || generoActual === 'lofi')));
        if (anclar) {
          // ±0.05 es margen de sobra para que se note el vaivén (el salto por paso es
          // ±0.03) sin cruzar la frontera entre "recto" y "shuffleado".
          state.swing = clampFn(state.swing + swingDelta,
            Math.max(0, swingIdiomatico - 0.05), swingIdiomatico + 0.05);
        } else {
          state.swing = clampFn(state.swing + swingDelta, esSwingFuerte ? 0.36 : 0.02, esSwingFuerte ? 0.62 : 0.28);
        }
      }
    }

    safeCall(window.requestStepGridVisualRefresh);
  }

  // ============================================
  // APPLY AUTO COMPOSER EVOLUTION
  // Evolución más profunda: cambia instrumentos, melodías, estructura
  // ============================================

  function applyAutoComposerEvolution(evolveSpeed = 0.5) {
    const state = window.state || {};
    resembrarVariacion('evolucion');
    const clampFn = window.clamp || ((v, min, max) => Math.max(min, Math.min(max, v)));

    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && window.patternsExplicitlyCleared) {
      window.patternsExplicitlyCleared = false;
    }

    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no evolucionar
    if (window.patternsExplicitlyCleared && !state.autoComposerEnabled) return;

    const depth = clampFn(Number(state.autoComposerEvolveDepth) || 0.4, 0.1, 0.8);
    let changes = 0;

    changes += evolveClipNotes(depth, evolveSpeed);

    // GATING: phrasePlan controla voice-leading estructural. Si activo, NO mutamos
    // patternBank melodico (rompia la linea armonica compuesta por el plan).
    // La evolucion estructural real ocurre via inheritAndEvolve dentro del plan.
    const _leadPlanLocked = typeof window.isPhrasePlanStructurallyLocked === 'function'
      && window.isPhrasePlanStructurallyLocked('lead');

    // Evolucionar patrones melódicos (probabilidad aumentada para mayor impacto)
    if (!_leadPlanLocked && azarDeVariacion() < evolveSpeed * 0.75) {
      const melodicTracks = Object.keys(state.channels || {}).filter(
        (trackId) => !safeCall(window.isDrumLikeInstrument, trackId, trackId) && !safeCall(window.isBassLikeTrack, trackId)
      );

      if (melodicTracks.length > 0) {
        const trackId = melodicTracks[Math.floor(azarDeVariacion() * melodicTracks.length)];
        const patterns = state.patternBank?.[trackId];

        if (patterns && patterns.length > 0) {
          const patternIdx = Math.floor(azarDeVariacion() * patterns.length);
          const pattern = patterns[patternIdx];

          if (pattern?.steps) {
            const changeCount = Math.floor(1 + depth * 3);
            for (let c = 0; c < changeCount; c++) {
              const stepIdx = Math.floor(azarDeVariacion() * 16);
              const step = pattern.steps[stepIdx];

              if (safeCall(window.isPatternStepActive, step)) {
                if (azarDeVariacion() < 0.3) {
                  pattern.steps[stepIdx] = 0;
                  changes += 1;
                } else if (typeof step === "object") {
                  step.noteOffset = (step.noteOffset || 0) + (azarDeVariacion() < 0.5 ? -2 : 2);
                  changes += 1;
                }
              } else if (azarDeVariacion() < depth * 0.4) {
                const offsets = [-7, -5, -3, 0, 2, 3, 5, 7, 12];
                pattern.steps[stepIdx] = {
                  active: true,
                  velocity: 70 + Math.floor(azarDeVariacion() * 30),
                  noteOffset: offsets[Math.floor(azarDeVariacion() * offsets.length)],
                  duration: 1,
                };
                changes += 1;
              }
            }
          }
        }
      }
    }

    // Evolucionar parámetros de synth (probabilidad aumentada)
    if (azarDeVariacion() < evolveSpeed * 0.65) {
      // Ajustar filtro ligeramente
      if (typeof state.filterCutoff === "number") {
        const cutoffDelta = (azarDeVariacion() - 0.5) * 800 * depth;
        state.filterCutoff = clampFn(state.filterCutoff + cutoffDelta, 200, 12000);
        changes += 1;
      }

      // Ajustar reverb
      if (typeof state.freeverb?.wet === "number") {
        const wetDelta = (azarDeVariacion() - 0.5) * 0.15 * depth;
        state.freeverb.wet = clampFn(state.freeverb.wet + wetDelta, 0.05, 0.6);
        changes += 1;
      }
    }

    // Evolucionar densidad de drums (probabilidad aumentada)
    if (azarDeVariacion() < evolveSpeed * 0.55) {
      const drumTracks = ["hihat", "clap"];
      drumTracks.forEach((track) => {
        if (state.lockedTracks?.has(track)) return;
        if (typeof window.generoSinPista === 'function' && window.generoSinPista(track)) return; // el género no la tiene
        const prob = state.probabilities?.[track];
        if (prob) {
          for (let i = 0; i < 16; i++) {
            if (i % 4 !== 0) { // No tocar downbeats
              const delta = (azarDeVariacion() - 0.5) * 0.2 * depth;
              prob[i] = clampFn((prob[i] || 0.5) + delta, 0.2, 0.95);
              changes += 1;
            }
          }
        }
      });
    }

    if (azarDeVariacion() < 0.28 + depth * 0.32 && evolvePhraseRoot(depth)) {
      changes += 1;
    }

    if (maybeQueueGenreTransition(depth, evolveSpeed)) {
      changes += 1;
    }

    if (changes > 0) {
      state.autoComposerBarsSinceInstrumentChange = 0;
      safeCall(window.refreshAutoComposerControls);
      safeCall(window.refreshAutoComposerStatus, `evolve ${changes} cambios`);
    }
    return changes;
  }

  // ============================================
  // EXPORTACION
  // ============================================

  const VariationSystemModule = {
    applyAutoComposerVariation,
    applyAutoComposerEvolution,
    aplicarTonicaAplazada,
  };

  // Export interno
  window._autoDjVariationSystem = VariationSystemModule;

  // Exports publicos
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (applyAutoComposerVariation)
  // export retirado (auditoría 2026-07-08, dictamen lotes A/B): quedaba PISADO por el ganador de carga; el cuerpo/namespace se conserva para sus consumidores léxicos/facade. (applyAutoComposerEvolution)

  console.log('[AutoDjVariationSystem] Modulo cargado');

})();

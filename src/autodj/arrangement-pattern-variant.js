/**
 * AUTO-MIGRATED: buildAutoDjArrangementPatternVariant (Fase 3)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 8 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('arrangement-pattern-variant') : Math.random());

  // ── LA BATERÍA VARÍA DENTRO DE SU IDIOMA (2026-09-25) ────────────────────────────────────
  // Oído: "en fusión y en asiandub la percusión va forzada, como metida con calzador". Esta función
  // variaba la batería como la melodía: cada paso, con un 25-33 %, se INVERTÍA a suerte
  // (Math.random, sin semilla) — así nacían palmadas en 1, 2, 3, 5 y 8 de asiandub, medidas en
  // directo casi cada compás. Un baterista no varía así: quita golpes, o añade los que su estilo
  // ya usa en otro sitio. Ahora, en las pistas de batería:
  //   · quitar se puede, salvo los anclajes (bombo en 0 y 8; caja y palmada en 4 y 12);
  //   · añadir solo en pasos del VOCABULARIO del género para esa pista (su patrón base y sus
  //     variantes escritas), y la caja y el charles además en el último tiempo (12-15), que es
  //     donde vive el redoble del fill de fin de frase;
  //   · con semilla por (género, canción, pista, variante): la misma canción, la misma batería.
  // Las pistas melódicas y el bajo siguen como estaban.
  const PISTAS_DE_BATERIA = /^(kick|snare|hihat|clap)$/;
  const ANCLAJES = { kick: [0, 8], snare: [4, 12], clap: [4, 12], hihat: [] };

  function vocabularioDelGenero(genero, pista, pasos) {
    const vocabulario = new Set();
    const anotar = (patron) => {
      const fila = patron && patron[pista];
      if (Array.isArray(fila)) fila.forEach((valor, paso) => { if (Number(valor) > 0 || valor === true) vocabulario.add(paso % pasos); });
    };
    const variantes = (window.GENRE_PATTERN_VARIATIONS || {})[genero] || {};
    // Si la CARA impone su batería, el vocabulario es el suyo (2026-09-25, la balada que crece): la unión
    // de todas las variantes de fusión cubre casi los 16 pasos, y el tramo quieto de la cara
    // acababa con 7 charles por compás donde su patrón pone 2.
    const receta = (window.state || {}).autoComposerSongRecipe;
    // Solo la BASE de la cara: la alta (drumVariantAlta) ya viaja en su propio patrón de origen, y
    // mezclarla aquí enseñaba al verso quieto de la balada que crece las cajas del 4×4 del clímax.
    const deLaCara = receta && String(receta.genre || '').toLowerCase() === genero
      ? [receta.drumVariant].filter((nombre) => nombre && variantes[nombre]) : [];
    if (deLaCara.length) {
      for (const nombre of deLaCara) anotar(variantes[nombre]);
      return vocabulario;
    }
    anotar((window.AUTO_COMPOSER_GENRE_PATTERNS || {})[genero]);
    for (const variante of Object.values(variantes)) anotar(variante);
    return vocabulario;
  }

  function variarBateriaConIdioma(trackId, sourcePattern, variationChance, indiceDeVariante) {
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    const pasos = sourcePattern.steps.length;
    const vocabulario = vocabularioDelGenero(genero, trackId, pasos);
    sourcePattern.steps.forEach((paso, indice) => { if (isPatternStepActive(paso)) vocabulario.add(indice); });
    const anclajes = new Set(ANCLAJES[trackId] || []);
    // El redoble del último tiempo solo donde la pista ya toca: sin caja en el patrón (el tramo quieto
    // de una cara), un redoble de caja es un golpe inventado, no un fill.
    const rellenaElFinal = (trackId === 'snare' || trackId === 'hihat')
      && sourcePattern.steps.some((paso) => isPatternStepActive(paso));
    const azar = window.StrudelPatterns;
    const aleatorio = (azar && typeof azar.mulberry32 === 'function')
      ? azar.mulberry32(azar.hashSeed(genero, Number(estado.autoComposerSongCounter) || 0, `bateria-idiomatica:${trackId}:${indiceDeVariante}`))
      : Math.random;
    return sourcePattern.steps.map((paso, indice) => {
      const suena = isPatternStepActive(paso) ? 1 : 0;
      if (aleatorio() >= variationChance) return suena;
      if (suena) return anclajes.has(indice) ? 1 : 0;
      const idiomatico = vocabulario.has(indice) || (rellenaElFinal && indice >= pasos - 4);
      return idiomatico ? 1 : 0;
    });
  }

  function buildAutoDjArrangementPatternVariant(trackId, sourcePatternId, intensity = 0.55) {
    // Si AutoDJ está activo, resetear flag
    if (state.autoComposerEnabled && patternsExplicitlyCleared) {
      patternsExplicitlyCleared = false;
    }
    // Si los patrones fueron limpiados explícitamente y AutoDJ NO está activo, no crear variantes
    if (patternsExplicitlyCleared && !state.autoComposerEnabled) return sourcePatternId;
  
    ensureTrackPatternState(trackId, sourcePatternId);
    const patterns = state.patternBank?.[trackId];
    if (!Array.isArray(patterns) || patterns.length === 0) return Math.max(0, Math.floor(Number(sourcePatternId) || 0));
    const safeSourceIndex = Math.max(0, Math.min(patterns.length - 1, Math.floor(Number(sourcePatternId) || 0)));
    const sourcePattern = patterns[safeSourceIndex] || patterns[0];
    if (!sourcePattern || !Array.isArray(sourcePattern.steps) || sourcePattern.steps.length !== STEPS) {
      return safeSourceIndex;
    }
    if (patterns.length >= MAX_PATTERNS_PER_TRACK) return safeSourceIndex;
  
    // Variación más alta para composición más dinámica estilo Suno
    const variationChanceBase = trackId === "hihat"
      ? 0.28
      : (trackId === "kick" || trackId === "bass" ? 0.18 : (trackId === "clap" ? 0.25 : 0.22));
    const variationChance = clamp(variationChanceBase + intensity * 0.15, 0.12, 0.42);
    const trackLower = String(trackId || "").toLowerCase();
    const melodicTrack = !isDrumLikeInstrument(trackId, trackId) && !/(bass|sub|808)/.test(trackLower);
    // Offsets melódicos variados incluyendo notas descendentes - más opciones para riqueza armónica
    const allMelodicOffsets = [-7, -5, -3, -2, 0, 2, 3, 4, 5, 7, 8, 10, 12, 14];
    // Seleccionar un subconjunto aleatorio para este patrón
    // LA BARAJA DE LOS DESVÍOS, CON SU DADO (2026-11-18). Era la única tirada de este archivo que seguía en el
    // Math.random compartido (Barajar.mezclar), y la que más tiraba de todo el motor: unas mil tiradas en seis compases.
    // Cada variante de más o de menos corría el azar de todo lo que viniera detrás; medido en blues, eso cambiaba la
    // copia genérica de la melodía que el solista toma en uno de cada diez clips, y la sección que vuelve la repetía
    // en todas las vueltas. Ahora sale de (género, canción, pista, n.º de variante), con la sal de la sesión.
    const estadoDeLaBaraja = window.state || {};
    const dadoDeLosDesvios = (window.AZAR_SEMBRADO !== false && window.Semillas && typeof window.Semillas.azar === 'function')
      ? window.Semillas.azar('desvios-de-la-variante', String(estadoDeLaBaraja.autoComposerGenre || ''), Number(estadoDeLaBaraja.autoComposerSongCounter) || 0,
        String(trackId || ''), patterns.length, window.Semillas.salDeLaSesion ? window.Semillas.salDeLaSesion() : '')
      : Math.random;
    const shuffled = allMelodicOffsets.slice();
    for (let hueco = shuffled.length - 1; hueco > 0; hueco -= 1) {
      const otro = Math.floor(dadoDeLosDesvios() * (hueco + 1));
      [shuffled[hueco], shuffled[otro]] = [shuffled[otro], shuffled[hueco]];
    }
    const melodicOffsets = shuffled.slice(0, 8);
    const nextPattern = createEmptyPattern();
    nextPattern.name = `${sourcePattern.name || trackId} Auto ${patterns.length + 1}`;
    nextPattern.color = PATTERN_COLORS[patterns.length % PATTERN_COLORS.length];
    const esBateria = PISTAS_DE_BATERIA.test(trackLower) && true;
    nextPattern.steps = esBateria ? variarBateriaConIdioma(trackLower, sourcePattern, variationChance, patterns.length) : sourcePattern.steps.map((step, idx) => {
      const current = isPatternStepActive(step) ? 1 : 0;
      if (tiradaDelCompas() >= variationChance) return current;
      // Mantener downbeats de kick
      if (trackId === "kick" && (idx === 0 || idx === 8)) return 1;
      // Mantener backbeats de snare
      if (trackId === "snare" && (idx === 4 || idx === 12)) return 1;
      // Clap complementa al snare - offbeat o en el mismo tiempo con probabilidad
      if (trackId === "clap" && (idx === 4 || idx === 12)) return tiradaDelCompas() < 0.7 ? 1 : 0;
      // Añadir claps extra en tiempos off para groove
      if (trackId === "clap" && (idx === 6 || idx === 14) && tiradaDelCompas() < 0.4) return 1;
      if (melodicTrack && current === 1 && tiradaDelCompas() < 0.5) {
        const offset = melodicOffsets[Math.floor(tiradaDelCompas() * melodicOffsets.length)];
        // Velocidad expresiva: acentos en downbeats, más suave en off-beats
        const isDownbeat = idx % 4 === 0;
        const isOffbeat = idx % 2 === 1;
        const accentBonus = isDownbeat ? 12 : (isOffbeat ? -8 : 0);
        const velocity = Math.max(58, Math.min(127, Math.round(72 + intensity * 36 + accentBonus + (tiradaDelCompas() * 16 - 8))));
        return {
          active: true,
          velocity,
          noteOffset: offset,
          duration: idx % 4 === 0 ? 2 : 1,
        };
      }
      const toggled = current ? 0 : 1;
      if (!melodicTrack || toggled !== 1) return toggled;
      const offset = melodicOffsets[Math.floor(tiradaDelCompas() * melodicOffsets.length)];
      // Velocidad expresiva para nuevas notas
      const isDownbeat = idx % 4 === 0;
      const isOffbeat = idx % 2 === 1;
      const accentBonus = isDownbeat ? 10 : (isOffbeat ? -6 : 0);
      const velocity = Math.max(58, Math.min(127, Math.round(74 + intensity * 34 + accentBonus + (tiradaDelCompas() * 14 - 7))));
      return {
        active: true,
        velocity,
        noteOffset: offset,
        duration: idx % 4 === 0 ? 2 : 1,
      };
    });
    nextPattern.velocity = Array.isArray(sourcePattern.velocity) ? [...sourcePattern.velocity] : nextPattern.velocity;
    nextPattern.probability = Array.isArray(sourcePattern.probability) ? [...sourcePattern.probability] : nextPattern.probability;
  
    patterns.push(nextPattern);
    return patterns.length - 1;
  }

  window.buildAutoDjArrangementPatternVariant = buildAutoDjArrangementPatternVariant;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] buildAutoDjArrangementPatternVariant cargado');
})();

/**
 * AUTO-MIGRATED: getAutoComposerClipStrumProfile (Fase 3)
 */
(function() {
  'use strict';

  function getAutoComposerClipStrumProfile(genre, step, stepDur, noteCount, sectionName = "loop") {
    const normalizedGenre = String(genre || "");
    const sectionKey = getAutoComposerSectionKey(sectionName);
    const riff = getAutoComposerRiffProfile(normalizedGenre);
    const genreTune = AUTO_COMPOSER_GENRE_INSTRUMENT_TUNING[normalizedGenre] || null;
    const gateMulTune = clamp(Number(genreTune?.strumGateMul) || 1, 0.65, 1.2);
    const spreadMulTune = clamp(Number(genreTune?.strumSpreadMul) || 1, 0.75, 1.2);
    if (normalizedGenre === "metal") {
      const isDrop = sectionKey === "drop";
      const isBreak = sectionKey === "break";
      return {
        directionDown: true,
        spreadSec: (isBreak ? 0.0068 : 0.0058) * riff.spreadMul * spreadMulTune,
        // Aumentado gateMul: antes 0.58/0.64, ahora 0.72/0.78 para notas más audibles
        gateMul: (isDrop ? 0.72 : 0.78) * riff.gateMul * gateMulTune,
        articulation: isDrop || step % 4 === 0 ? "accent" : "palm-mute",
      };
    }
    if (normalizedGenre === "punk") {
      const isDrop = sectionKey === "drop";
      const isBreak = sectionKey === "break";
      return {
        directionDown: step % 2 === 0,
        spreadSec: (isBreak ? 0.0075 : 0.0065) * spreadMulTune,
        // Aumentado gateMul: antes 0.52-0.66, ahora 0.7-0.8 para notas más audibles
        gateMul: (isDrop ? 0.76 : (isBreak ? 0.7 : 0.8)) * gateMulTune,
        articulation: isDrop || step % 4 === 2 ? "accent" : "palm-mute",
      };
    }
    if (normalizedGenre === "reggae" || normalizedGenre === "ska") {
      const isBreak = sectionKey === "break";
      const isBuild = sectionKey === "build";
      return {
        directionDown: step % 2 !== 0,
        spreadSec: (isBuild ? 0.0078 : 0.0086) * riff.spreadMul * spreadMulTune,
        // Aumentado gateMul: antes 0.46/0.56, ahora 0.72/0.82 para notas más audibles
        gateMul: (isBreak ? 0.82 : 0.72) * riff.gateMul * gateMulTune,
        articulation: isBreak ? "normal" : "skank",
      };
    }
    if (normalizedGenre === "flamenco") {
      const mod = ((Number(step) || 0) % 16 + 16) % 16;
      const isRemate = mod >= 13;
      const isStrong = mod === 0 || mod === 5 || mod === 9;
      const palo = String(((window.state || {}).autoComposerSongRecipe || {}).subgenre || "").toLowerCase();
      const hondo = /^(solea|fandango|siguiriya|seguiriya|cana|tientos)$/.test(palo);   // +tientos (caza gemelas 08-28: rasgueaba festero sobre melodía honda)
      // LOS CONTRAS IBAN HACIA ABAJO (2026-07-30). El comentario de aquí abajo ya decía lo que
      // había que hacer —"contras/fantasmas hacia arriba"— pero la condición incluía
      // explícitamente los pasos 2, 7 y 11, que son precisamente los GOLPES MEDIOS que el
      // generador del rasgueo coloca entre los acentos (los llama "up-strokes" en su propio
      // código). Resultado medido en el snapshot headless: 228 golpes hacia abajo contra 10
      // hacia arriba, el 4% de contras. Un rasgueado sin alternancia no es un rasgueado, es una
      // fila de pinchazos, y es lo que el usuario oyó como "siempre repetitivos".
      // Ahora alternan de verdad: acentos (0/5/9) abajo, medios (2/3/7/10/11) arriba, remate
      // en abanico abajo hacia el "1". Y el contra barre MÁS RÁPIDO que el golpe pleno, porque
      // sube con la uña del índice, no con los cuatro dedos.
      const esContra = mod === 2 || mod === 3 || mod === 7 || mod === 10 || mod === 11;
      return {
        // Rasgueado: golpes fuertes hacia abajo, contras/fantasmas hacia arriba,
        // remate final de abanico creciendo hacia el siguiente compas.
        directionDown: (isStrong || isRemate) && !esContra,
        spreadSec: (isRemate ? 0.0056 : (isStrong ? 0.0072 : (esContra ? 0.0055 : 0.0084))) * spreadMulTune,
        gateMul: (hondo ? (isStrong ? 0.62 : 0.52) : (isRemate ? 0.38 : (isStrong ? 0.56 : 0.46))) * gateMulTune,
        articulation: isStrong || isRemate ? "accent" : "normal",
      };
    }
    if (normalizedGenre === "pop") {
      const isDrop = sectionKey === "drop";
      return {
        directionDown: step % 2 === 0,
        spreadSec: 0.0082 * riff.spreadMul * spreadMulTune,
        gateMul: (isDrop ? 0.72 : 0.78) * riff.gateMul * gateMulTune,
        articulation: step % 4 === 0 ? "accent" : "normal",
      };
    }
    if (normalizedGenre === "rock") {
      const isDrop = sectionKey === "drop";
      return {
        directionDown: step % 2 === 0,
        spreadSec: 0.0074 * riff.spreadMul * spreadMulTune,
        gateMul: (isDrop ? 0.68 : 0.74) * riff.gateMul * gateMulTune,
        articulation: (isDrop && step % 2 === 0) || (noteCount >= 4 && step % 4 === 0) ? "accent" : "palm-mute",
      };
    }
    // El GESTO por familia vive en su propio archivo (perfiles-de-rasgueo.js); aquí solo se
    // enruta. Cada uno devuelve null si el género no es suyo.
    // Knob para el A/B con el oído artificial: en false se cae al rasgueo de abajo (el que
    // había antes del censo de idiomatismo del 09-15), que es justo el control que hace falta
    // para medir si el gesto por familia mejora algo o solo lo cambia.
    const familias = window.PerfilesDeRasgueo;
    const perfilDeFamilia = familias && (
      familias.chankDeFunk(normalizedGenre, step, sectionKey, riff, spreadMulTune, gateMulTune)
      || familias.batidaDeBossa(normalizedGenre, step, riff, spreadMulTune, gateMulTune)
      || familias.apagadoDeRock(normalizedGenre, step, sectionKey, riff, spreadMulTune, gateMulTune)
      || familias.shuffleDeBlues(normalizedGenre, step, riff, spreadMulTune, gateMulTune)
      || familias.compingDeJazz(normalizedGenre, step, riff, spreadMulTune, gateMulTune)
      || familias.guajeoDeSalsa(normalizedGenre, step, riff, spreadMulTune, gateMulTune)
      || familias.skankDeRagga(normalizedGenre, step, sectionKey, riff, spreadMulTune, gateMulTune)
    );
    if (perfilDeFamilia) return perfilDeFamilia;
    return {
      directionDown: true,
      spreadSec: 0.008 * spreadMulTune,
      gateMul: 0.78 * gateMulTune,
      articulation: "normal",
    };
  }

  window.getAutoComposerClipStrumProfile = getAutoComposerClipStrumProfile;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerClipStrumProfile cargado');
})();

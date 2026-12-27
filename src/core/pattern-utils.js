// Helpers de matemática de patrones rítmicos y scoring Markov.
// Migrados del monolito app.js (lote 6). Funciones puras (densidad/similitud/
// comparación) + scoring del generador Markov, ya consumidas por
// src/ui/attach-markov-controls.js y src/core/generate-markov-candidate.js.
// scoreMarkovPattern lee markovState y MARKOV_ANCHORS, globals de app.js
// accesibles en runtime (entorno léxico global compartido entre scripts).
(function () {
  "use strict";

  // Fracción de steps activos en un patrón (0..1).
  function patternDensity(pattern) {
    if (!pattern || !pattern.length) return 0;
    let active = 0;
    for (let i = 0; i < pattern.length; i += 1) active += pattern[i] ? 1 : 0;
    return active / pattern.length;
  }

  // Similitud entre dos patrones de igual longitud: fracción de steps coincidentes (0..1).
  function patternSimilarity(a, b) {
    if (!a || !b || a.length !== b.length || !a.length) return 0;
    let same = 0;
    for (let i = 0; i < a.length; i += 1) same += a[i] === b[i] ? 1 : 0;
    return same / a.length;
  }

  // Mezcla candidate hacia source con probabilidad por step proporcional a la similitud:
  // a mayor similitud objetivo, más steps se conservan del patrón fuente.
  function blendPatternBySimilarity(source, candidate, similarity) {
    if (!source || source.length !== candidate.length) return candidate;
    const keepSourceChance = clamp(similarity, 0, 1);
    const blended = candidate.map((value, index) => (Math.random() < keepSourceChance ? source[index] : value));
    return blended;
  }

  // Puntúa un patrón candidato del generador Markov: cercanía a la densidad y similitud
  // objetivo, más preservación de los steps ancla del track. Pondera densidad>similitud>anclas.
  function scoreMarkovPattern(trackName, sourcePattern, candidatePattern) {
    const densityScore = 1 - Math.abs(patternDensity(candidatePattern) - markovState.targetDensity);
    const similarityScore = 1 - Math.abs(patternSimilarity(sourcePattern, candidatePattern) - markovState.similarity);
    let anchorScore = 1;
    const anchors = MARKOV_ANCHORS[trackName];
    if (markovState.preserveAnchors && anchors?.length) {
      let anchorMatches = 0;
      anchors.forEach((step) => {
        if (candidatePattern[step] === sourcePattern[step]) anchorMatches += 1;
      });
      anchorScore = anchorMatches / anchors.length;
    }
    return densityScore * 0.5 + similarityScore * 0.35 + anchorScore * 0.15;
  }

  // ¿Difieren dos patrones? true también si no son arrays comparables (longitud distinta).
  function markovPatternChanged(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return true;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) return true;
    }
    return false;
  }

  window.patternDensity = patternDensity;
  window.patternSimilarity = patternSimilarity;
  window.blendPatternBySimilarity = blendPatternBySimilarity;
  window.scoreMarkovPattern = scoreMarkovPattern;
  window.markovPatternChanged = markovPatternChanged;
})();

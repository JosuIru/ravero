/**
 * AUTO-COMPOSER — Respiración REAL para vientos (WIND_BREATH)
 *
 * Auditoría 2026-07-02 (idiomatismo): un viento (ney, flauta, sax, trompeta...)
 * no puede sonar en legato perpetuo — el intérprete respira. El humanizer ya
 * calculaba una "respiración" pero solo retrasaba el onset de la nota siguiente:
 * la anterior seguía sonando entera → nunca había SILENCIO real ("stream continuo
 * a synth", el ney/flauta inexpresivos). Aquí se aplica en COMPOSICIÓN, sobre las
 * notas del clip del lead: cada pocas notas (o cuando lleva demasiados steps
 * soplando seguidos) se RECORTA la nota previa para dejar ≥1 step de silencio
 * antes de la siguiente. La melodía no cambia (mismas notas, mismos onsets):
 * cambia la articulación — frases que terminan y aire entre ellas.
 *
 * Determinista (sin Math.random): el umbral varía con el startStep para que las
 * respiraciones no caigan siempre en el mismo sitio del compás, pero el mismo
 * clip produce siempre el mismo fraseo (verificable en headless).
 *
 * Solo bancos de viento/metal (misma clase que el vibrato del trigger). Las
 * cuerdas/plucked no respiran así y quedan fuera.
 *
 */
(function() {
  'use strict';

  const WIND_BANK_REGEX = /(ney|nay|kawala|kaval|flute|recorder|clarinet|sax|oboe|mizmar|zurna|bagpipe|duduk|shakuhachi|panflute|pan-flute|whistle|trumpet|cornet|trombone|flugelhorn|fluegelhorn|french-horn|tuba)/;
  // La gaita es la excepción cultural: el fuelle sopla continuo (no respira por nota).
  const CONTINUOUS_AIR_REGEX = /bagpipe/;

  function applyWindBreathToClipNotes(notes, options = {}) {
    if (!Array.isArray(notes) || notes.length < 4) return 0;
    const bankId = String(options.bankId || '').toLowerCase();
    if (!WIND_BANK_REGEX.test(bankId) || CONTINUOUS_AIR_REGEX.test(bankId)) return 0;

    const sorted = notes
      .filter((note) => note && Number.isFinite(Number(note.startStep)))
      .sort((a, b) => Number(a.startStep) - Number(b.startStep));
    if (sorted.length < 4) return 0;

    let notesSinceBreath = 0;
    let stepsBlowing = 0;
    let breaths = 0;
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const prevStart = Number(prev.startStep);
      const currStart = Number(curr.startStep);
      const prevDur = Math.max(1, Math.round(Number(prev.durationSteps) || 1));
      const gapSteps = currStart - (prevStart + prevDur);
      notesSinceBreath += 1;
      stepsBlowing += prevDur;
      if (gapSteps >= 1) {
        // La melodía ya respira aquí sola: cuenta como aire tomado.
        notesSinceBreath = 0;
        stepsBlowing = 0;
        continue;
      }
      // Umbral variable con la posición (5-7 notas) para que la respiración no caiga
      // siempre en el mismo punto del compás; ~20 steps = 5 pulsos soplando seguidos
      // es el tope físico razonable de una frase de viento.
      const breathThreshold = 5 + (currStart % 3);
      if (notesSinceBreath < breathThreshold && stepsBlowing < 20) continue;
      const roomSteps = currStart - prevStart;
      if (roomSteps < 2) continue; // notas pegadas: no hay sitio para aire sin comerse la nota
      prev.durationSteps = Math.max(1, roomSteps - 1);
      notesSinceBreath = 0;
      stepsBlowing = 0;
      breaths += 1;
    }
    return breaths;
  }

  window.applyWindBreathToClipNotes = applyWindBreathToClipNotes;
  console.log('[AutoComposer.WindBreath] Modulo cargado');
})();

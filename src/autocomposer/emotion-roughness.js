/**
 * ASPEREZA EMOCIONAL — que el ROCE de la línea oiga lo que siente la canción.
 * ============================================================================
 * EmotionEngine declara por canción una `dissonance` en [0,06 … 0,50]: la furia
 * quiere tensión (0,50), la serenidad no (0,06). Ese número tenía lectores en
 * symbolic-composer (que escribe 0 de 602 clips melódicos: ruta muerta) y como
 * modulador secundario en tension-ornaments/emotion-contour — pero NINGUNA capa
 * viva escribía cromatismo por él. Medido en eval:artistica (2026-09-01):
 * aspereza-línea declarada vs realizada r = 0,00. Canal mudo.
 *
 * Esta capa es la hermana de emotion-contour.js: se aplica después de componer,
 * sobre las notas ya escritas, cubriendo todas las rutas sin tocar generadores.
 *
 * CÓMO — APROXIMACIÓN CROMÁTICA, la forma más idiomática de roce melódico: cuando
 * una nota corta se acerca a la siguiente por tono entero, se desplaza 1 semitono
 * hacia su objetivo. El intervalo resultante es de semitono (lo que un oyente
 * llama "pisa y resuelve") y es EXACTAMENTE lo que mide el eje aspereza-línea de
 * la auditoría (proporción de intervalos de 1/6/11 st): transformación y métrica
 * hablan el mismo idioma — la lección del contorno v1, que falló por no hacerlo.
 *
 *  - SALE DE LA ESCALA A PROPÓSITO: ese es el punto. Pero el roce es ELEGIDO
 *    (siempre resuelve por semitono en la nota siguiente, que sigue siendo la que
 *    el generador escribió) y ACOTADO (±1 st: no puede romper registro ni ámbito).
 *  - ADITIVA sobre el idioma del género: solo AÑADE roce cuando la emoción lo
 *    pide (dosis 0 por debajo del umbral); nunca quita el que el género ya tiene
 *    (arabic/asiandub viven con roce alto por idioma y no se tocan a la baja).
 *  - DETERMINISTA: el sorteo de qué candidatos se convierten NO consume
 *    Math.random (una llamada de más desalinea toda la secuencia sembrada de los
 *    A/B — la lección de la semilla) — usa un hash de posición×altura.
 *  - AUTOLIMITADA: solo convierte aproximaciones de tono entero ya existentes,
 *    con tope de dosis; una frase conjunta y serena apenas ofrece candidatos.
 *
 * Knob: window.EMOTION_ROUGHNESS_SHAPING — false lo desactiva entero; un número
 * multiplica la dosis (2 = el doble de conversiones). Default 1. El nivel fino lo
 * fija el oído, no esta cabecera.
 * Auditoría: npm run eval:aspereza (A/B controlado, knob como única variable) y
 * eval:artistica (eje "aspereza-línea declarado vs realizado", sobre corpus).
 */
(function () {
  'use strict';

  // Por debajo de esto la emoción no pide roce (serenidad 0,06, alegría/amor 0,10,
  // esperanza 0,12 quedan fuera; tristeza 0,22 roza; furia 0,50 dosis plena).
  const UMBRAL_DE_DISONANCIA = 0.18;
  // Disonancia que da la dosis máxima (la de furia, tras el escalado por fase).
  const DISONANCIA_PLENA = 0.5;
  // Fracción máxima de candidatos convertidos con dosis plena y knob 1. Más de
  // esto y toda aproximación es cromática: deja de ser gesto para ser tic.
  const DOSIS_MAXIMA = 0.45;

  /**
   * notas: array de notas MIDI del clip (devuelve un array NUEVO si hay cambios).
   * No recibe tónica ni escala: el desplazamiento es ±1 st hacia una nota que el
   * generador ya escribió — el "fuera de escala" es deliberado y resuelve solo.
   */
  function applyEmotionRoughnessToClipNotes(notas) {
    // DARK, EXCLUIDO: mismo criterio que el contorno — su ostinato ES la narrativa
    // y tres regresiones de carácter enseñaron a no tocarle la línea.
    if (String(window.state?.autoComposerGenre || "").toLowerCase() === "dark") return notas;
    // SOBRE UN BORDÓN FIJO, NO (2026-10-26, el usuario en asiandub/templo con quienSono: notas «desafinadas»).
    // Medido en templo: 28 de 616 notas del dan tranh fuera del frigio —Fa♯, La, Re, Mi— y TODAS eran esta
    // aproximación cromática (furia, disonancia 0,50). En una banda la nota de paso cromática resuelve contra
    // un acorde que se mueve; aquí la tanpura clava la tónica en cada compás y lo que no está en el raga no
    // se oye como tensión, se oye como nota mal afinada. El color de asiandub/indian lo ponen el meend y el
    // kampita en trigger-one-shot, no un semitono fuera de la escala.
    // + nativeamerican (2026-10-27, ficha de auditoría: 6,5 % de notas fuera de la pentatónica en «meditativo»,
    // solista y bordón, todas aproximaciones cromáticas de esta capa sobre el drone ancestral): pentatónica
    // sin microtonos y tónica clavada = la misma física que el templo.
    if (/^(asiandub|indian|nativeamerican)$/.test(String(window.state?.autoComposerGenre || "").toLowerCase())) return notas;
    if (window.EMOTION_ROUGHNESS_SHAPING === false) return notas;
    const knob = Number(window.EMOTION_ROUGHNESS_SHAPING);
    const multiplicadorDeDosis = Number.isFinite(knob) && knob > 0 ? knob : 1;
    if (!Array.isArray(notas) || notas.length < 6) return notas;

    const motor = window.EmotionEngine;
    if (!motor || typeof motor.getEmotionDissonance !== 'function') return notas;
    let disonancia = null;
    try { disonancia = motor.getEmotionDissonance(); } catch (_e) { return notas; }
    if (!Number.isFinite(disonancia) || disonancia < UMBRAL_DE_DISONANCIA) return notas;

    const dosis = Math.min(1, (disonancia - UMBRAL_DE_DISONANCIA) / (DISONANCIA_PLENA - UMBRAL_DE_DISONANCIA))
      * DOSIS_MAXIMA * multiplicadorDeDosis;
    if (dosis <= 0) return notas;

    // Orden temporal para encontrar aproximaciones; se devuelve el orden original.
    const indices = notas.map((_n, i) => i)
      .sort((a, b) => (Number(notas[a].startStep) || 0) - (Number(notas[b].startStep) || 0));

    const nuevas = notas.slice();
    let cambiada = false;
    for (let k = 0; k < indices.length - 1; k += 1) {
      const i = indices[k];
      const j = indices[k + 1];
      const actual = nuevas[i];
      const objetivo = nuevas[j];
      const alturaActual = Math.round(Number(actual.pitch) || 0);
      const alturaObjetivo = Math.round(Number(objetivo.pitch) || 0);
      // Candidata: aproximación por tono entero a la nota siguiente, y la nota que
      // se movería no es más larga que su objetivo (el apoyo pisa, no se instala).
      if (Math.abs(alturaObjetivo - alturaActual) !== 2) continue;
      const duracionActual = Number(actual.durationSteps ?? actual.duration) || 1;
      const duracionObjetivo = Number(objetivo.durationSteps ?? objetivo.duration) || 1;
      if (duracionActual > duracionObjetivo) continue;
      // Que no encadene: si la nota ANTERIOR ya quedó a semitono de esta, dejarla
      // (dos cromatismos seguidos suenan a glissando de teclado, no a apoyo).
      if (k > 0) {
        const previa = Math.round(Number(nuevas[indices[k - 1]].pitch) || 0);
        if (Math.abs(alturaActual - previa) === 1) continue;
      }
      // Sorteo determinista por posición×altura (sin Math.random: reproducible).
      const semillaLocal = ((Number(actual.startStep) || 0) * 7 + alturaActual * 13 + alturaObjetivo * 3) % 97;
      if (semillaLocal / 97 >= dosis) continue;

      nuevas[i] = Object.assign({}, actual, { pitch: alturaActual + Math.sign(alturaObjetivo - alturaActual) });
      cambiada = true;
    }
    return cambiada ? nuevas : notas;
  }

  window.applyEmotionRoughnessToClipNotes = applyEmotionRoughnessToClipNotes;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[EmotionRoughness] cargado');
})();

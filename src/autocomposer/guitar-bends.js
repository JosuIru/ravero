/**
 * BENDS Y SLIDES DE GUITARRA — la nota no se pulsa: se llega a ella.
 * ============================================================================
 * Auditoría 2026-08-22 (manos de guitarrista): el sampler sabe DESLIZAR desde hace meses
 * (`note.slideFromMidi` → trigger-one-shot rampa el detune desde esa altura hasta la nota,
 * 60-220 ms según el intervalo, nunca más de un tercio de la nota). Lo usan el 303, el oud,
 * el sitar. Ninguna guitarra lo pedía, y el blues sin bends no es blues: el bend de un tono
 * de la 4ª subiendo a la 5ª, el de la b7 subiendo a la tónica y el "curl" de cuarto/medio
 * tono de la 3ª menor hacia la mayor SON el género. El slide de entrada a una nota es el
 * gesto del country, el soul y el funk.
 *
 * Reglas, para que sea gesto y no tic:
 *  · BEND solo sobre notas ESTRUCTURALES (≥ 3 pasos) cuyo grado lo pide: la 5ª (se llega
 *    desde la 4ª: un tono) y la tónica (desde la b7: un tono); la b3 sostenida no se
 *    desliza: sube +50 cents MIENTRAS suena (bendUpCents, la tercera neutra que
 *    symbolic-composer ya hacía en su ruta — esto lo lleva a la ruta PhraseBank, por
 *    donde sale de verdad el lead de blues). El grado se mide contra la tónica.
 *  · SLIDE de entrada solo al ENTRAR de frase (tras ≥ 2 pasos de silencio), desde 2-3
 *    semitonos por debajo.
 *  · DOSIS por género (blues 0,45 · rock/hardrock/grunge 0,25 · country/soul/funk 0,3),
 *    determinista por nota; nunca dos bends seguidos.
 *  · Solo bancos de guitarra en pistas de solista. Solo escribe `slideFromMidi`: ni alturas,
 *    ni ritmo. Knob: window.GUITAR_BENDS = false.
 */
(function () {
  'use strict';

  const DOSIS_POR_GENERO = {
    blues: 0.45, rock: 0.25, hardrock: 0.25, grunge: 0.25, punk: 0.1, funkrock: 0.3,
    // funk/soul 0,3→0,15 (2026-09-07, oído: "nota de guitarra estirada" en jazz-funk; se
    // apilaba con los slides de la técnica de banda sobre el mismo lead).
    country: 0.3, soul: 0.15, funk: 0.15, pop: 0.15, reggae: 0.15, ska: 0.1,
  };

  function hash01(seed, salt) {
    let x = ((seed | 0) * 2654435761 + (salt | 0) * 40503) >>> 0;
    x ^= x >>> 13; x = (x * 1274126177) >>> 0; x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }

  function aplicarBendsDeGuitarra(notas, opciones) {
    if (window.GUITAR_BENDS === false) return 0;
    if (!Array.isArray(notas) || notas.length < 2) return 0;
    const config = opciones || {};
    const genero = String(config.genero || '').toLowerCase();
    let dosis = Number.isFinite(Number(config.dosis)) ? Number(config.dosis) : (DOSIS_POR_GENERO[genero] || 0);
    // EL BEND DEL GUITARRISTA (2026-08-28, lector de bendSemis): «interruptor» no dobla
    // (bendSemis 0 → dosis 0), «fuzz-wah»/«lamento» doblan ancho (bendSemis 2 → dosis
    // ×1.5 y base garantizada aunque el género no traiga dosis propia).
    const modeloBend = window.GuitarristaDeLaCancion ? window.GuitarristaDeLaCancion.modelo() : null;
    if (modeloBend && Number.isFinite(modeloBend.bendSemis)) {
      if (modeloBend.bendSemis <= 0) dosis = 0;
      else dosis = Math.max(dosis, 0.25 * modeloBend.bendSemis) * (modeloBend.bendSemis >= 2 ? 1.5 : 1);
    }
    if (dosis <= 0) return 0;
    const tonica = Number(config.tonica);
    if (!Number.isFinite(tonica)) return 0;
    const seed = Math.abs(Math.round(Number(config.seed) || 0));
    const ordenadas = notas
      .filter((n) => n && Number.isFinite(Number(n.startStep)) && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => Number(a.startStep) - Number(b.startStep));
    let gestos = 0;
    let ultimoGestoIdx = -9;
    for (let i = 0; i < ordenadas.length; i += 1) {
      const n = ordenadas[i];
      const pitch = Math.round(Number(n.pitch));
      // IDEMPOTENTE: el gesto se guarda como intervalo RELATIVO (`bendDesde`) y el origen
      // absoluto se recalcula desde el pitch ACTUAL en cada pasada. Sin esto, si la nota se
      // plegaba de octava entre dos refrescos, `slideFromMidi` quedaba rancio (medido:
      // orígenes a −10 y +14 semitonos, que el sampler descarta y el gesto se pierde).
      if (Number.isFinite(Number(n.bendDesde)) && Number(n.bendDesde) !== 0) {
        n.slideFromMidi = Math.max(24, pitch + Number(n.bendDesde));
        gestos += 1; ultimoGestoIdx = i;
        continue;
      }
      if (Number.isFinite(Number(n.slideFromMidi)) && Number(n.slideFromMidi) > 0) continue;   // ya deslizaba (otro idioma)
      if (i - ultimoGestoIdx < 2) continue;                                                      // nunca dos seguidos
      const dur = Math.max(1, Math.round(Number(n.durationSteps) || 1));
      const grado = (((pitch - Math.round(tonica)) % 12) + 12) % 12;
      const prev = ordenadas[i - 1];
      const huecoAntes = prev ? Number(n.startStep) - (Number(prev.startStep) + Math.max(1, Number(prev.durationSteps) || 1)) : 99;
      let desde = null;
      // BEND de entrada (se llega desde abajo): estructural y en grado que lo pide.
      if (dur >= 3) {
        if (grado === 7) desde = pitch - 2;          // 4ª → 5ª, un tono: EL bend del blues
        else if (grado === 0) desde = pitch - 2;     // b7 → tónica (gesto de solo)
        else if (grado === 3 && !(Number(n.bendUpCents) > 0) && hash01(seed, i * 7 + 1) < dosis) {
          // b3 sostenida → TERCERA NEUTRA: la nota se ataca en su sitio y SUBE +50 cents
          // mientras suena (bendUpCents, el modelo que symbolic-composer ya usa en su ruta;
          // aquí llega a la ruta PhraseBank, por donde sale el lead de blues). Ni menor ni
          // mayor: el sonido del blues.
          n.bendUpCents = 50;
          gestos += 1; ultimoGestoIdx = i;
          continue;
        }
      }
      // SLIDE de entrada de frase (si no hay bend que lo justifique).
      if (desde === null && huecoAntes >= 2 && dur >= 2) {
        desde = pitch - (hash01(seed, i * 13) < 0.5 ? 2 : 3);
      }
      if (desde === null) continue;
      if (hash01(seed, i * 7 + 1) >= dosis) continue;
      n.bendDesde = desde - pitch;                 // relativo: sobrevive a los pliegues de octava
      n.slideFromMidi = Math.max(24, desde);
      gestos += 1;
      ultimoGestoIdx = i;
    }
    return gestos;
  }

  window.aplicarBendsDeGuitarra = aplicarBendsDeGuitarra;
})();

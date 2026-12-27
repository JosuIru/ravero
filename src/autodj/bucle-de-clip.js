/**
 * BUCLE DE CLIP — cuántos compases escribe un generador antes de que el clip se repita (2026-10-24)
 */
(function () {
  'use strict';

  // EL BUCLE SOLO SI LA ARMONÍA SE REPITE (2026-10-24, lector una-armonia: bossa 17 % de compases con dos verdades,
  // igual en sus tres canciones). Los generadores de banda escriben como mucho 8 compases y el clip los repite en bucle
  // hasta su duración (16). Vale si la progresión del clip se repite cada 8; la de banda NO siempre lo hace (bossa:
  // compás 4 en Si♭ y compás 12 en Fa por las mutaciones de la segunda mitad) y entonces el bajo y la guitarra repetían
  // la primera mitad mientras el piano, que escribe los 16, seguía la progresión: dos acordes a la vez. Si las raíces
  // del clip no se repiten cada `tope`, se escribe el clip entero. Knob: window.BUCLE_SOLO_SI_LA_ARMONIA_SE_REPITE = false.
  function compasesAEscribirDelClip(compasesDelClip, raicesPorCompas, tope = 8) {
    const compases = Math.max(1, Math.round(Number(compasesDelClip) || 1));
    if (compases <= tope || window.BUCLE_SOLO_SI_LA_ARMONIA_SE_REPITE === false || !Array.isArray(raicesPorCompas)) return Math.min(compases, tope);
    const claseDe = (raiz) => ((Math.round(Number(raiz)) % 12) + 12) % 12;
    for (let compas = tope; compas < Math.min(compases, raicesPorCompas.length); compas += 1) {
      if (claseDe(raicesPorCompas[compas]) !== claseDe(raicesPorCompas[compas % tope])) return Math.min(compases, 16);
    }
    return tope;
  }

  window.BucleDeClip = {
    compasesAEscribir: compasesAEscribirDelClip,
  };
})();

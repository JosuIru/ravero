/**
 * SALUD DEL MOTIVO — el peso estructural de cada nota y las dos pasadas de limpieza.
 * ============================================================================
 * Extraído de palimpsesto-corpus.js (2026-09-19) por el guardián de tamaño de archivo.
 * Aquí vive lo que decide QUÉ notas sobreviven a la erosión: cuánto "es el motivo" cada
 * nota (arranque, duración, cima/valle del contorno), cuáles son sus dos ANCLAS afinadas
 * y la pasada que evita acordes accidentales y notas pisadas en una voz solista.
 *
 * Puro a propósito (check:motorpuro): no toca document/audio/reloj/localStorage — solo
 * mira el motivo que recibe. El corpus y su salud viven en palimpsesto-corpus.js.
 */
(function() {
  'use strict';

  // Cuánto "es el motivo" cada nota. Pesa el arranque (la primera nota es el nombre
  // de la frase), la duración (lo largo se recuerda) y ser cima o valle del contorno
  // (el dibujo es lo último que se olvida de una melodía). Lo accesorio son las notas
  // de paso cortas del medio — y son las primeras que se caen.
  function pesosEstructurales(motivo) {
    const grados = motivo.grados;
    const alturas = grados.map((nota) => nota.g);
    const cima = Math.max.apply(null, alturas);
    const valle = Math.min.apply(null, alturas);
    return grados.map((nota, indice) => {
      let peso = Number(nota.dur) || 1;
      if (indice === 0) peso += 3;                              // el arranque
      if (indice === grados.length - 1) peso += 1;              // el cierre, algo menos
      if (nota.g === cima || nota.g === valle) peso += 2;       // el dibujo
      return peso;
    });
  }

  // Las dos notas más estructurales son las ANCLAS: lo que la memoria sigue teniendo
  // afinado. Con la salud baja, todo lo demás se desliza hacia el ancla anterior en
  // vez de desviarse a un grado vecino. La diferencia es la que hay entre una frase
  // que se simplifica y una que desafina.
  function anclasDelMotivo(motivo) {
    const pesos = window.SaludDelMotivo.pesosEstructurales(motivo);
    return new Set(pesos
      .map((peso, indice) => ({ peso, indice }))
      .sort((a, b) => b.peso - a.peso || a.indice - b.indice)
      .slice(0, 2)
      .map((entrada) => entrada.indice));
  }

  // Una sola voz no debe crear acordes accidentales ni notas que se pisan.
  // Esta pasada conserva la identidad del motivo y solo corrige problemas de
  // ejecución que harían parecer defectuosa una transformación válida.
  function revisarFrasePerfecta(notas) {
    const ordenadas = (Array.isArray(notas) ? notas : [])
      .filter((nota) => nota && Number.isFinite(Number(nota.startStep)) && Number.isFinite(Number(nota.pitch)))
      .sort((a, b) => Number(a.startStep) - Number(b.startStep) || Number(b.velocity) - Number(a.velocity));
    const limpias = [];
    for (const nota of ordenadas) {
      const anterior = limpias[limpias.length - 1];
      if (anterior && Number(anterior.startStep) === Number(nota.startStep)) continue;
      if (anterior) {
        const espacio = Number(nota.startStep) - Number(anterior.startStep);
        anterior.durationSteps = Math.max(1, Math.min(Number(anterior.durationSteps) || 1, espacio));
      }
      limpias.push({ ...nota, pitch: Math.round(Number(nota.pitch)) });
    }
    return limpias;
  }

  window.SaludDelMotivo = {
    pesosEstructurales,
    anclasDelMotivo,
    revisarFrasePerfecta,
  };
})();

/**
 * LECTOR "dos-climax" — ¿el empuje de dinámica del clímax cae donde el plan pone el clímax? (2026-10-07)
 * ================================================================================================
 * Fase E2 del plan de compositores: hay varias definiciones de clímax que no se hablan. Dos de ellas
 * mandan sobre lo que se OYE en la canción entera:
 *   · song-shape (isSongClimax / getSongShapeVelocityMul): el empuje de velocidad del último tramo
 *     empieza en una FRACCIÓN fija de su propio reloj (0,60-0,82 según el género);
 *   · PlanDeCancion.climaxEnBar: la sección real de la forma donde está el clímax; ahí disparan la
 *     apoteosis del tema (song-theme), la pieza del drop y los risers.
 * Si no coinciden, la música sube de intensidad en un sitio y "llega" en otro.
 *
 *   CLIMAX-DESCUADRADO  el empuje de song-shape empieza a ≥ 8 compases del clímax del plan.
 *                       UMBRAL PROVISIONAL (2026-10-07): una frase de ocho; recalibrar.
 *   CLIMAX-CUADRADO     informativo, con la distancia.
 */
'use strict';

const DISTANCIA_MAXIMA = 8;

// Se compara con el clímax del plan VIGENTE en el compás donde arranca el empuje: el plan se rehace en
// el compás 1, cuando el reroll fija el largo real de la canción (house pasa de 96 a 104), y en 96
// compases de un género de 76 cabe una canción y media. Tomar el primer valor grabado medía un plan
// que ya no existía (primera versión de este lector, mismo día).
function medir(grabacion) {
  const filas = grabacion.porCompas || [];
  const inicioDeLaForma = filas.findIndex((fila) => fila.climaxDeLaForma === true);
  const referencia = inicioDeLaForma >= 0 ? filas[inicioDeLaForma] : filas.find((fila) => Number.isFinite(fila.climaxDelPlan));
  const inicioDelPlan = referencia && Number.isFinite(referencia.climaxDelPlan) && Number.isFinite(referencia.compasAbsoluto)
    ? filas.indexOf(referencia) + (referencia.climaxDelPlan - referencia.compasAbsoluto) : -1;
  return { inicioDeLaForma, inicioDelPlan: inicioDelPlan >= 0 && inicioDelPlan < filas.length ? inicioDelPlan : -1, total: filas.length };
}

module.exports = {
  nombre: 'dos-climax',
  pregunta: '¿el empuje de dinámica del clímax cae donde el plan pone el clímax?',
  medir,
  leer(grabacion) {
    const { inicioDeLaForma, inicioDelPlan, total } = medir(grabacion);
    if (inicioDeLaForma < 0 && inicioDelPlan < 0) return [];
    const describir = (indice) => (indice < 0 ? 'nunca' : `compás ${indice}`);
    const detalle = `song-shape empuja desde el ${describir(inicioDeLaForma)}; el plan pone el clímax en el ${describir(inicioDelPlan)} (de ${total})`;
    if (inicioDeLaForma < 0 || inicioDelPlan < 0) return [{ clase: 'CLIMAX-DESCUADRADO', pista: 'forma', detalle }];
    const distancia = Math.abs(inicioDeLaForma - inicioDelPlan);
    // CUADRADO es el caso BUENO y va marcado `informativo` (2026-10-17): sin la marca, el censo y el boletín lo contaban como
    // fallo y la nota de forma salía 3,6 con 35 de 36 canciones bien (el boletín apuntaba a esta clase). La que acusa es DESCUADRADO.
    const descuadrado = distancia >= DISTANCIA_MAXIMA;
    return [{ clase: descuadrado ? 'CLIMAX-DESCUADRADO' : 'CLIMAX-CUADRADO', pista: 'forma', detalle: `${detalle}: ${distancia} compases`, ...(descuadrado ? {} : { informativo: true }) }];
  },
  autoprueba() {
    const grabacion = (inicioForma, compasPlan) => ({
      porCompas: Array.from({ length: 96 }, (_, compas) => ({
        compasAbsoluto: 200 + compas, climaxDelPlan: 200 + compasPlan, climaxDeLaForma: compas >= inicioForma && compas < 94,
      })),
    });
    const clase = (g) => (module.exports.leer(g)[0] || {}).clase;
    const juntos = clase(grabacion(68, 70));
    const lejos = clase(grabacion(60, 80));
    return { ok: juntos === 'CLIMAX-CUADRADO' && lejos === 'CLIMAX-DESCUADRADO', detalle: `a 2 compases → ${juntos} · a 20 → ${lejos}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} dos-climax: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}

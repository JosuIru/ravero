/**
 * LECTOR "bucle-de-club" — ¿la batería de club es un bucle que se queda, o un dado por compás? (2026-10-28)
 * ================================================================================================
 * Una caja de ritmos repite el patrón y varía en SITIOS de la frase (condiciones de trig de Elektron: `4:4`,
 * `8:8`, el relleno). La variación estilo Strudel rotaba el charles cada dos compases y le quitaba golpes en
 * cada uno: el bucle no volvía nunca. Esto mira el charles (`rejillaBateria.hihat`) compás a compás dentro de
 * una misma fase y cuenta qué parte de los compases repite el anterior y cuántos dibujos distintos salen por
 * frase de ocho. Un bucle de club repite ≥ 60 % y saca ≤ 3 dibujos por frase.
 *   DADO_POR_COMPAS  < 40 % de compases repetidos con ≥ 32 compases de charles.
 *   BUCLE_DE_CLUB    el resumen, para leerlo.
 *   npm run censo -- --lectores=bucle-de-club --genres=techno,house --canciones=3
 */
'use strict';

const REPETICION_MINIMA = 0.4;
const COMPASES_MINIMOS = 32;

module.exports = {
  nombre: 'bucle-de-club',
  pregunta: '¿el charles de club se queda en bucle y varía en sitios de la frase, o cambia cada compás?',
  leer(grabacion, pieza = 'hihat') {
    const filas = grabacion.porCompas || [];
    let comparables = 0; let repetidos = 0; let compasesConCharles = 0;
    const dibujosPorFrase = new Map();
    filas.forEach((fila, compas) => {
      const dibujo = (fila.rejillaBateria || {})[pieza];
      if (!dibujo) return;
      compasesConCharles += 1;
      const frase = Math.floor(compas / 8);
      (dibujosPorFrase.get(frase) || dibujosPorFrase.set(frase, new Set()).get(frase)).add(dibujo);
      const anterior = compas > 0 ? (filas[compas - 1].rejillaBateria || {})[pieza] : null;
      if (!anterior || filas[compas - 1].fase !== fila.fase) return;
      comparables += 1;
      if (anterior === dibujo) repetidos += 1;
    });
    if (compasesConCharles < COMPASES_MINIMOS || !comparables) return [];
    const repeticion = repetidos / comparables;
    const frases = [...dibujosPorFrase.values()].map((dibujos) => dibujos.size);
    const mediaDeDibujos = frases.reduce((suma, valor) => suma + valor, 0) / frases.length;
    return [{
      clase: repeticion < REPETICION_MINIMA ? 'DADO_POR_COMPAS' : 'BUCLE_DE_CLUB', pista: pieza,
      detalle: `${Math.round(repeticion * 100)} % de compases repiten el anterior · ${mediaDeDibujos.toFixed(1)} dibujos por frase de 8 · ${compasesConCharles} compases con charles`,
    }];
  },
};
module.exports.autoprueba = function autoprueba() {
  const grabacionCon = (dibujoDelCompas) => ({ porCompas: Array.from({ length: 40 }, (_, compas) => ({ fase: 'groove', rejillaBateria: { hihat: dibujoDelCompas(compas) } })) });
  const base = '..X...X...X...X.';
  const bucle = grabacionCon((compas) => (compas % 4 === 3 ? '..X...X...X...XX' : base));
  const dado = grabacionCon((compas) => base.slice(compas % 4) + base.slice(0, compas % 4) + (compas % 3 ? '' : ''));
  const claseDe = (grabacion) => (module.exports.leer(grabacion)[0] || {}).clase;
  return { ok: claseDe(bucle) === 'BUCLE_DE_CLUB' && claseDe(dado) === 'DADO_POR_COMPAS', detalle: `bucle con anacrusa → ${claseDe(bucle)} · rotación por compás → ${claseDe(dado)}` };
};

/**
 * LECTOR "forma-de-la-cancion" — ¿qué forma tiene cada canción, y es la misma en todas? (2026-12-18)
 * ================================================================================================
 * El usuario: «techno parece que sigue teniendo siempre la misma forma las canciones… o no se aplica todo lo
 * que hacemos o algo nos sobreescribe». `dramaturgia` dice si la forma se OYE dentro de una canción; ninguno
 * decía si dos canciones tienen la MISMA. Este escribe la forma tal como sonó —sección, compases y cuántas
 * pistas melódicas suenan en ella— en una línea por canción, para ponerlas una debajo de otra.
 *   npm run censo -- --lectores=forma-de-la-cancion --genres=techno --canciones=6
 */
'use strict';

const pistasQueSuenan = (fila) => Object.entries(fila.pistas || {})
  .filter(([, datos]) => datos.notas > 0 && !datos.muted && datos.volumen > 0).map(([pista]) => pista);

module.exports = {
  nombre: 'forma-de-la-cancion',
  pregunta: '¿qué forma tiene cada canción (secciones, compases, capas) y es la misma en todas?',
  leer(grabacion) {
    const bloques = [];
    for (const fila of grabacion.porCompas) {
      const etiqueta = String(fila.seccion || fila.fase || '?');
      let bloque = bloques[bloques.length - 1];
      // La canción acaba en la primera intro tras un outro/final: lo demás es de la siguiente.
      if (bloque && etiqueta === 'intro' && /^(outro|final)$/.test(bloque.etiqueta)) break;
      if (!bloque || bloque.etiqueta !== etiqueta) bloques.push(bloque = { etiqueta, compases: 0, capas: 0, vecesPorPista: {}, golpesPorPieza: {}, energia: 0 });
      bloque.compases += 1;
      bloque.capas += pistasQueSuenan(fila).length;
      bloque.energia += Number(fila.energia) || 0;
      for (const pista of pistasQueSuenan(fila)) bloque.vecesPorPista[pista] = (bloque.vecesPorPista[pista] || 0) + 1;
      for (const [pieza, golpes] of Object.entries(fila.bateria || {})) {
        bloque.golpesPorPieza[pieza] = (bloque.golpesPorPieza[pieza] || 0) + (Array.isArray(golpes) ? golpes.length : Number(golpes) || 0);
      }
    }
    if (!bloques.length) return [];
    const total = bloques.reduce((suma, bloque) => suma + bloque.compases, 0);
    const forma = bloques.map((bloque) => `${bloque.etiqueta} ${bloque.compases}c/${Math.round(bloque.capas / bloque.compases)}p`).join(' · ');
    // Quién decidió: la forma sorteada (state.autoComposerSongForm) y la carta de ruptura (cuántos breaks y de cuánto).
    const decisiones = [grabacion.forma && `forma ${typeof grabacion.forma === 'string' ? grabacion.forma : JSON.stringify(grabacion.forma).slice(0, 60)}`,
      grabacion.cartaDeRuptura && `ruptura ${typeof grabacion.cartaDeRuptura === 'string' ? grabacion.cartaDeRuptura : JSON.stringify(grabacion.cartaDeRuptura).slice(0, 60)}`].filter(Boolean).join(' · ');
    return [{ clase: 'FORMA', pista: '(canción)', detalle: `${total} compases · ${forma}${decisiones ? ' ‖ ' + decisiones : ''}`, datos: { silueta: bloques.map((bloque) => bloque.etiqueta).join('-'), total,
      // Por sección, lo que hace que la forma se OIGA: qué pistas suenan (en la mitad de sus compases o más), cuánta batería y la energía.
      secciones: bloques.map((bloque) => ({ seccion: bloque.etiqueta, compases: bloque.compases, energia: Math.round(bloque.energia / bloque.compases * 100) / 100,
        pistas: Object.keys(bloque.vecesPorPista).filter((pista) => bloque.vecesPorPista[pista] >= bloque.compases / 2).sort(),
        golpesPorCompas: Object.fromEntries(Object.entries(bloque.golpesPorPieza).map(([pieza, golpes]) => [pieza, Math.round(golpes / bloque.compases * 10) / 10])) })) } }];
  },
};

module.exports.autoprueba = function autoprueba() {
  const { grabacionSintetica } = require('./resumen-por-pista');
  const seccionDelCompas = (compas) => ['intro', 'groove', 'peak', 'outro'][Math.floor(compas / 4)];
  const lectura = module.exports.leer(grabacionSintetica({ compases: 16, seccionDelCompas, pistasDelCompas: () => ({ bass: {}, pad: {} }) }))[0];
  return { ok: lectura.datos.silueta === 'intro-groove-peak-outro' && /16 compases/.test(lectura.detalle), detalle: lectura.detalle };
};

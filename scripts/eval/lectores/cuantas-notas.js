/**
 * LECTOR "cuantas-notas" — ¿cuántas alturas distintas canta cada voz por frase de ocho? (2026-10-28)
 * ================================================================================================
 * La queja de fondo del usuario con la electrónica: «cantan mucho y pegan poco». La investigación de
 * aparatos (docs/investigacion/aparatos-electronica-2026-10-28) da la vara: el cuantizador del Marbles
 * con STEPS alto deja solo tónica (peso 255) y quinta (192), «el bajo de techno de una o dos notas», y un
 * riff de club se mueve en ≤ 4 alturas por frase; la variación es de timbre, no de notas nuevas.
 * Esto cuenta, por pista con figura (≥ 2 notas por compás) y por frase de 8 compases:
 *   clases   clases de altura distintas (media por frase);
 *   raíz+5ª  % de notas que caen en la raíz del acorde vigente o su quinta (fila.raices de la pista).
 *   CANTA_MUCHO  bajo con > 4 clases por frase, o voz melódica de club con > 6.
 *   NOTAS        el resumen, para leerlo.
 *   npm run censo -- --lectores=cuantas-notas --genres=techno,house,goa --canciones=3
 */
'use strict';

const PASOS = 16;
const TOPE_DEL_BAJO = 4;
const TOPE_MELODICO = 6;
const ES_BAJO = /bass|sub/i;
const ES_COLCHON = /pad|drone|texture|perc|drum|kick|snare|hihat|clap/i;

module.exports = {
  nombre: 'cuantas-notas',
  pregunta: '¿cuántas alturas distintas canta cada voz por frase, y cuánto se queda en raíz y quinta?',
  leer(grabacion) {
    const porPista = {};
    grabacion.porCompas.forEach((fila, compas) => {
      for (const [pista, notas] of Object.entries(fila.notas || {})) {
        if (ES_COLCHON.test(pista) || !notas.length) continue;
        const ficha = porPista[pista] || (porPista[pista] = { frases: new Map(), notas: 0, enRaizOQuinta: 0, compases: 0 });
        const frase = Math.floor(compas / 8);
        const clases = ficha.frases.get(frase) || ficha.frases.set(frase, new Set()).get(frase);
        const raiz = (fila.raices || {})[pista];
        ficha.compases += 1;
        for (const [, altura] of notas) {
          const clase = ((Math.round(altura) % 12) + 12) % 12;
          clases.add(clase);
          ficha.notas += 1;
          if (Number.isFinite(raiz) && (clase === raiz || clase === (raiz + 7) % 12)) ficha.enRaizOQuinta += 1;
        }
      }
    });
    return Object.entries(porPista)
      .filter(([, ficha]) => ficha.compases >= 8 && ficha.notas / ficha.compases >= 2)
      .map(([pista, ficha]) => {
        const tamanos = [...ficha.frases.values()].map((clases) => clases.size);
        const media = tamanos.reduce((suma, valor) => suma + valor, 0) / tamanos.length;
        const tope = ES_BAJO.test(pista) ? TOPE_DEL_BAJO : TOPE_MELODICO;
        return {
          clase: media > tope ? 'CANTA_MUCHO' : 'NOTAS', pista,
          detalle: `${media.toFixed(1)} clases por frase de 8 (tope ${tope}) · ${Math.round(ficha.enRaizOQuinta / ficha.notas * 100)} % en raíz o quinta · ${(ficha.notas / ficha.compases).toFixed(1)} notas por compás`,
        };
      });
  },
};
module.exports.autoprueba = function autoprueba() {
  const grabacionCon = (notasDelCompas) => ({ porCompas: Array.from({ length: 16 }, (_, compas) => ({ notas: { bass: notasDelCompas(compas) }, raices: { bass: 9 } })) });
  const techno = grabacionCon(() => [[0, 33, 1, 100], [4, 33, 1, 90], [8, 40, 1, 90], [12, 45, 1, 90]]);
  const cantarin = grabacionCon((compas) => [0, 3, 6, 9, 12].map((paso, indice) => [paso, 33 + ((compas + indice) * 2) % 12, 1, 90]));
  const leerUna = (grabacion) => module.exports.leer(grabacion)[0] || {};
  const deTechno = leerUna(techno); const deCantarin = leerUna(cantarin);
  return { ok: deTechno.clase === 'NOTAS' && /100 % en raíz/.test(deTechno.detalle) && deCantarin.clase === 'CANTA_MUCHO', detalle: `${deTechno.detalle} || ${deCantarin.clase}: ${deCantarin.detalle}` };
};

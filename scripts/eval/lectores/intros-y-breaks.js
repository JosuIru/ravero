/**
 * LECTOR "intros-y-breaks" — ¿qué suena en la intro y en el break, y se mueve algo dentro? (2026-12-28)
 * ================================================================================================
 * Usuario: «las intros y los breaks de las composiciones a veces se quedan un poco pobres». `cuerpo` da la media de
 * voces por sección y deja la intro fuera del veredicto; `dramaturgia` mira las fronteras. Ninguna cuenta lo que pasa
 * DENTRO de una intro o de un break, que es donde se oye lo pobre: pocas voces, y las mismas de principio a fin.
 * Por cada tramo seguido de intro o de break (fase macro, o sección de banda con ese nombre):
 *   voces melódicas vivas, notas y golpes de batería por compás, y las capas de cada frase de 4 compases.
 *   POBRE  = de media ≤ 1,5 voces melódicas y menos de la cuarta parte de las notas del cuerpo de la canción.
 *   QUIETO = 8 compases o más en los que no entra ni sale ninguna capa (batería incluida) y las notas no crecen.
 * No juzga el gusto: un break de una voz sola puede ser el mejor momento de la canción. Dice dónde mirar.
 * OJO: la batería es la rejilla del compositor; lo que se decide al sonar (schedule-note, máscaras) no se ve aquí.
 *   npm run censo -- --lectores=intros-y-breaks --genres=techno,house,rock --canciones=3
 */
'use strict';

const { suenaEnElCompas } = require('../../lib/nota-sonando');

const COMPASES_DE_FRASE = 4;
const VOCES_DE_TRAMO_POBRE = 1.5;
const PARTE_DE_LAS_NOTAS_DEL_CUERPO = 0.25;
const COMPASES_DE_TRAMO_QUIETO = 8;

function claseDelCompas(fila) {
  const nombres = `${fila.fase || ''} ${fila.seccion || ''}`.toLowerCase();
  if (/\bintro/.test(nombres)) return 'intro';
  if (/\b(break|breakdown|bridge|puente|interlude)/.test(nombres)) return 'break';
  return null;
}

function medirElCompas(grabacion, compas) {
  const fila = grabacion.porCompas[compas];
  const capas = [];
  let notas = 0;
  for (const [pista, datos] of Object.entries(fila.pistas || {})) {
    if (!suenaEnElCompas(grabacion.porCompas, compas, pista) || !(datos.volumen > 0.01) || datos.muted || datos.permiso === false) continue;
    capas.push(pista);
    notas += Number(datos.notas) || 0;
  }
  const piezas = Object.entries(fila.bateria || {}).filter(([, golpes]) => Number(golpes) > 0);
  const golpes = piezas.reduce((suma, [, cuenta]) => suma + Number(cuenta), 0);
  return { capas, notas, golpes, piezas: piezas.map(([pieza]) => pieza) };
}

const media = (valores) => (valores.length ? valores.reduce((suma, valor) => suma + valor, 0) / valores.length : 0);

module.exports = {
  nombre: 'intros-y-breaks',
  pregunta: '¿qué suena en la intro y en el break, y se mueve algo dentro?',
  leer(grabacion) {
    const medidas = grabacion.porCompas.map((fila, compas) => ({ clase: claseDelCompas(fila), ...medirElCompas(grabacion, compas) }));
    const cuerpo = medidas.filter((medida, compas) => !medida.clase && !/outro/i.test(`${grabacion.porCompas[compas].fase} ${grabacion.porCompas[compas].seccion}`));
    const notasDelCuerpo = media(cuerpo.map((medida) => medida.notas));
    const vocesDelCuerpo = media(cuerpo.map((medida) => medida.capas.length));

    const tramos = [];
    medidas.forEach((medida, compas) => {
      if (!medida.clase) return;
      const ultimo = tramos[tramos.length - 1];
      if (ultimo && ultimo.clase === medida.clase && ultimo.fin === compas) { ultimo.fin = compas + 1; return; }
      tramos.push({ clase: medida.clase, inicio: compas, fin: compas + 1 });
    });
    if (!tramos.length) return [{ clase: 'SIN-INTRO-NI-BREAK', informativo: true, pista: '(canción)', detalle: `${medidas.length} compases sin intro ni break` }];

    return tramos.map((tramo) => {
      const compases = medidas.slice(tramo.inicio, tramo.fin);
      const voces = media(compases.map((medida) => medida.capas.length));
      const notas = media(compases.map((medida) => medida.notas));
      const golpes = media(compases.map((medida) => medida.golpes));
      const frases = [];
      for (let desde = 0; desde < compases.length; desde += COMPASES_DE_FRASE) {
        const frase = compases.slice(desde, desde + COMPASES_DE_FRASE);
        const capas = [...new Set(frase.flatMap((medida) => medida.capas))].sort();
        const piezas = [...new Set(frase.flatMap((medida) => medida.piezas))].sort();
        frases.push({ firma: `${capas.join('+') || '(nada)'}${piezas.length ? ` | ${piezas.join(',')}` : ''}`,
          notas: media(frase.map((medida) => medida.notas)), golpes: media(frase.map((medida) => medida.golpes)) });
      }
      const mismasCapas = new Set(frases.map((frase) => frase.firma)).size === 1;
      const primera = frases[0];
      const ultima = frases[frases.length - 1];
      const noCrece = ultima.notas + ultima.golpes <= 1.15 * (primera.notas + primera.golpes);
      const pobre = voces <= VOCES_DE_TRAMO_POBRE && notas < PARTE_DE_LAS_NOTAS_DEL_CUERPO * notasDelCuerpo;
      const quieto = compases.length >= COMPASES_DE_TRAMO_QUIETO && mismasCapas && noCrece;
      const etiquetas = [pobre ? 'POBRE' : '', quieto ? 'QUIETO' : ''].filter(Boolean);
      return {
        clase: `${tramo.clase.toUpperCase()}${etiquetas.length ? `-${etiquetas.join('-')}` : ''}`,
        informativo: !etiquetas.length,
        pista: '(canción)',
        detalle: `c${tramo.inicio}-${tramo.fin - 1} (${compases.length}) · ${voces.toFixed(1)} voces (cuerpo ${vocesDelCuerpo.toFixed(1)}) · `
          + `${notas.toFixed(0)} notas/compás (cuerpo ${notasDelCuerpo.toFixed(0)}) · ${golpes.toFixed(0)} golpes\n`
          + frases.map((frase, orden) => `      f${orden + 1}: ${frase.firma} · ${frase.notas.toFixed(0)}n ${frase.golpes.toFixed(0)}g`).join('\n'),
      };
    });
  },
};

module.exports.autoprueba = function autoprueba() {
  const { grabacionSintetica } = require('./resumen-por-pista');
  const seccionDelCompas = (compas) => (compas < 8 ? 'intro' : 'verse');
  const clasesDe = (pistasDelCompas) => module.exports.leer(grabacionSintetica({ pistasDelCompas, seccionDelCompas })).map((hallazgo) => hallazgo.clase).join(',');
  const sola = clasesDe((compas) => (compas < 8 ? { pad: { notas: 1 } } : { bass: {}, pad: {}, lead: {}, keys: {} }));
  const viva = clasesDe((compas) => (compas < 4 ? { pad: {}, keys: {} } : { bass: {}, pad: {}, lead: {}, keys: {} }));
  return { ok: sola === 'INTRO-POBRE-QUIETO' && viva === 'INTRO', detalle: `una voz ocho compases → ${sola} · capas que entran → ${viva}` };
};

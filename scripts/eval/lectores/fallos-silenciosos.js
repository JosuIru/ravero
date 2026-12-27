/**
 * LECTOR de fallos silenciosos de instrumento (sucesor de censo-fallos-silenciosos.js):
 *   CAE-DEFECTO  el id no resuelve ('default') o solo por palabras ('heuristica')
 *   SIN-SAMPLES  resuelve a banco real sin manifest en disco
 *   ROL-AJENO    timbre de bajo en pista melódica, o pista de bajo sin timbre de bajo
 *   SIN-MAPA     escribe notas y el género no le asigna instrumento → genérico por nombre de pista
 *   OCIOSA       la pista está en el arreglo, con fader > 0, y sus clips no llevan ni una nota en toda
 *                la canción: se crea y se mezcla para nada. ¿Hace falta? (Un canal del mezclador SIN
 *                pista en el arreglo es residuo inofensivo y no se cuenta.)
 *   DELEGADA     igual que OCIOSA pero la traza dice que se vació a propósito (informativo)
 *   GÉNERO-SIN-MAPA  el género entero no está en GENRE_TRACK_INSTRUMENTS (un hallazgo, no seis)
 * El silencio (MUDA/NUNCA-SUENA) es del lector compone-y-no-suena.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { resumenPorPista, grabacionSintetica } = require('./resumen-por-pista');
const RAIZ = path.resolve(__dirname, '..', '..', '..');

const esPistaDeBajo = (pista) => /bass|sub|reese|808/.test(pista); // 'reese' es PISTA de bajo en dnb/dubstep/jungle
// 'bajo' (2026-10-17): los bancos propios se llaman en castellano (bajo-outrun) y el lector marcaba ROL-AJENO.
const esInstrumentoDeBajo = (instrumento) => /(^|-)(bass|bajo|sub|808|reese|growl)(-|$)|infernalbass|upright-bass/.test(instrumento);
const BAJOS_LEGITIMOS_NO_LLAMADOS_BAJO = /synth|acid|organ|pedal|tuba|contrabass|cello/;

module.exports = {
  nombre: 'fallos-silenciosos',
  pregunta: '¿suena el instrumento que el género pide?',
  leer(grabacion) {
    const hallazgos = [];
    const resumen = resumenPorPista(grabacion);
    if (!grabacion.generoConMapa) {
      hallazgos.push({ clase: 'GÉNERO-SIN-MAPA', pista: '*', detalle: `"${grabacion.generoMotor}" no tiene entrada en GENRE_TRACK_INSTRUMENTS: todas sus pistas suenan con genéricos` });
    }
    for (const [pista, ficha] of Object.entries(resumen)) {
      if (grabacion.generoConMapa && ficha.conNotas >= 8 && ficha.sinMapa >= ficha.conNotas / 2) {
        hallazgos.push({ clase: 'SIN-MAPA', pista, detalle: `sin instrumento del género en ${ficha.sinMapa}/${ficha.conNotas} compases → genérico "${Object.keys(ficha.instrumentos).join('/')}"` });
      }
      const clipsEnArreglo = (grabacion.clipsPorPista || {})[pista] || 0;
      if (ficha.conNotas === 0 && ficha.faderMax > 0.05 && clipsEnArreglo > 0) {
        // Vaciada A PROPÓSITO (su traza dice quién y por qué: el grave lo lleva el sintético, la
        // política del colchón…) = delegación de diseño; sin traza que lo explique = ociosa de verdad.
        const generadores = Object.keys((grabacion.generadoresPorPista || {})[pista] || {});
        // Trazas que YA dicen quién calla y por qué (2026-10-17: la ronda nocturna daba 21 OCIOSAS y las 21 llevaban
        // traza — plan-rest de la sección, la guitarra de metal que espera, el bordón celta que no va en la danza…).
        const vaciadaAPropósito = generadores.find((g) => /mudo|muted|Exclusivo|delegad|plan-rest|silenc|Espera|SinBordon|IntentionalRest|FueraDeIdioma|Calla/i.test(g));
        if (vaciadaAPropósito) {
          hallazgos.push({ clase: 'DELEGADA', pista, informativo: true, detalle: `clips vaciados por diseño (${vaciadaAPropósito}); el canal sigue con fader ${ficha.faderMax.toFixed(2)}` });
        } else {
          hallazgos.push({ clase: 'OCIOSA', pista, detalle: `${clipsEnArreglo} clips vacíos sin traza que lo explique (${generadores.join(', ') || 'sin generador'}), fader hasta ${ficha.faderMax.toFixed(2)}` });
        }
      }
      for (const [clave, veces] of Object.entries(ficha.fuentes)) {
        if (veces < 2) continue;
        const [fuente, tipo, destino] = clave.split(':');
        const pedido = Object.keys(ficha.instrumentos).join('/');
        if (fuente === 'default') hallazgos.push({ clase: 'CAE-DEFECTO', pista, detalle: `"${pedido}" no resuelve → 'lead' (${veces} compases)` });
        else if (fuente === 'heuristica') hallazgos.push({ clase: 'CAE-DEFECTO', pista, detalle: `"${pedido}" solo resuelve por palabras → ${destino} (${veces} compases)` });
        if (tipo === 'real-bank') {
          const manifest = grabacion.manifests[destino];
          if (!manifest || !fs.existsSync(path.join(RAIZ, manifest))) {
            hallazgos.push({ clase: 'SIN-SAMPLES', pista, detalle: `banco ${destino} sin manifest en disco (${manifest || 'sin manifestUrl'})` });
          }
        }
      }
      for (const [instrumento, veces] of Object.entries(ficha.instrumentos)) {
        if (veces < 4 || !instrumento) continue;
        const instrumentoBajo = esInstrumentoDeBajo(instrumento.toLowerCase());
        if (!esPistaDeBajo(pista) && instrumentoBajo) hallazgos.push({ clase: 'ROL-AJENO', pista, detalle: `pista melódica con timbre de bajo "${instrumento}" (${veces} compases)` });
        if (esPistaDeBajo(pista) && !instrumentoBajo && !BAJOS_LEGITIMOS_NO_LLAMADOS_BAJO.test(instrumento)) {
          hallazgos.push({ clase: 'ROL-AJENO', pista, detalle: `pista de bajo con "${instrumento}" (${veces} compases)` });
        }
      }
    }
    for (const aviso of grabacion.avisosConsola) hallazgos.push({ clase: 'CAE-DEFECTO', pista: '?', detalle: `consola: ${aviso}` });
    return hallazgos;
  },
};

// Control de la propia vara: siembra el defecto y un caso limpio; tiene que separarlos.
module.exports.autoprueba = function autoprueba() {
  const hallazgos = module.exports.leer(grabacionSintetica({ pistasDelCompas: () => ({
    lead: { instrumento: 'inventado-xyz', resuelto: { source: 'default', kind: 'synth', destino: 'lead' } },
    pad: { instrumento: 'reese', resuelto: { source: 'map', kind: 'synth', destino: 'reese' } },
    keys: {},
  }) }));
  const clases = Object.fromEntries(hallazgos.map((hallazgo) => [hallazgo.pista, hallazgo.clase]));
  const ok = clases.lead === 'CAE-DEFECTO' && clases.pad === 'ROL-AJENO' && !clases.keys;
  return { ok, detalle: `id inventado → ${clases.lead || 'limpia'} · pad con reese → ${clases.pad || 'limpia'} · sana → ${clases.keys || 'limpia'}` };
};

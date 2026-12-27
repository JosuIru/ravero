/**
 * LECTOR "que-suena-en-el-pico" — ¿qué capas suenan en el pico y se mueve por dentro? (2026-11-14)
 * ================================================================================================
 * Usuario, tras la baraja de builds: «mira los peak». Por cada pico (peak/drop/final) de la canción: largo, capas
 * melódicas por frase de 8 y golpes de batería por compás. MISMAS_CAPAS = todas las frases del pico con las mismas capas.
 *   npm run censo -- --lectores=que-suena-en-el-pico --genres=hardtechno,industrial,gabber,hardcore,dark --canciones=3
 */
'use strict';

const ES_BATERIA = /kick|snare|hihat|clap|tom|cymbal|ride|crash|perc|808/i;
const ES_PICO = /^(peak|drop|final)$/i;

function picosDe(grabacion) {
  const picos = [];
  let actual = null;
  grabacion.porCompas.forEach((fila) => {
    if (ES_PICO.test(fila.fase)) { if (!actual) picos.push(actual = []); actual.push(fila); } else actual = null;
  });
  return picos;
}

module.exports = {
  nombre: 'que-suena-en-el-pico',
  pregunta: '¿qué capas suenan en el pico y cambian frase a frase?',
  leer(grabacion) {
    return picosDe(grabacion).map((pico, indice) => {
      const frases = [];
      for (let desde = 0; desde < pico.length; desde += 8) {
        const capas = new Set();
        for (const fila of pico.slice(desde, desde + 8)) {
          for (const [pista, datos] of Object.entries(fila.pistas || {})) {
            if (!ES_BATERIA.test(pista) && datos.notas && !datos.muted && datos.volumen > 0.05) capas.add(pista);
          }
        }
        frases.push([...capas].sort().join('+') || '∅');
      }
      const golpes = pico.map((fila) => Object.values(fila.bateria || {}).reduce((suma, valor) => suma + valor, 0));
      const rejillas = new Set(pico.map((fila) => JSON.stringify(fila.rejillaBateria || {})));
      const bombos = {};
      for (const fila of pico) { const bombo = (fila.rejillaBateria || {}).kick || 'sin-bombo'; bombos[bombo] = (bombos[bombo] || 0) + 1; }
      const bombosMasUsados = Object.entries(bombos).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([rejilla, veces]) => `${rejilla}×${veces}`).join(' ');
      return {
        clase: frases.length > 1 && new Set(frases).size === 1 ? 'MISMAS_CAPAS' : 'CAPAS_QUE_SE_MUEVEN',
        pista: `pico${indice + 1}`,
        detalle: `${pico.length} compases (${pico[0].fase}) · ${frases.join(' / ')} · batería ${Math.min(...golpes)}-${Math.max(...golpes)} golpes/compás, ${rejillas.size} rejillas distintas · bombo ${bombosMasUsados}`,
      };
    });
  },
};
module.exports.autoprueba = function autoprueba() {
  const fila = (capas) => ({ fase: 'peak', bateria: { kick: 4 }, rejillaBateria: { kick: 'X...X...X...X...' }, pistas: Object.fromEntries(['lead', 'synth_stab'].map((pista) => [pista, { notas: capas.includes(pista) ? 4 : 0, volumen: 0.8 }])) });
  const quieto = module.exports.leer({ porCompas: Array.from({ length: 16 }, () => fila(['lead', 'synth_stab'])) })[0];
  const movido = module.exports.leer({ porCompas: Array.from({ length: 16 }, (_, compas) => fila(compas < 8 ? ['lead'] : ['synth_stab'])) })[0];
  return { ok: quieto.clase === 'MISMAS_CAPAS' && movido.clase === 'CAPAS_QUE_SE_MUEVEN', detalle: `quieto → ${quieto.clase} · movido → ${movido.clase}` };
};

/**
 * LECTOR "timbre" — ¿dos pistas suenan A LA VEZ con el mismo instrumento? (2026-09-22)
 * ================================================================================================
 * Dos voces con el mismo banco no se separan en la mezcla: se oyen como una sola, más gorda y
 * más confusa, y el arreglo pierde la voz que se había escrito. Salió de oído más de una vez
 * ("tres pistas con el mismo banco en classical", el Hammond del bubble que la melodía tomaba
 * prestado en reggae) y ningún lector lo miraba: `fallos-silenciosos` juzga cada pista SOLA.
 *
 *   TIMBRE-DUPLICADO  dos pistas melódicas que suenan (notas, fader, turno) con el mismo destino
 *                     resuelto durante ≥ 16 compases. Umbral: dos frases de ocho; menos es un
 *                     cruce puntual. El unísono buscado (la flauta que dobla al fiddle) usa
 *                     instrumentos distintos y no salta.
 */
'use strict';

const COMPASES_MINIMOS = 16;

const suena = (datos) => datos.notas > 0 && datos.volumen > 0.01 && !datos.muted && datos.permiso !== false;
const destinoDe = (datos) => (datos.resuelto && datos.resuelto.destino) || datos.instrumento || '';

function medir(grabacion) {
  const parejas = new Map();   // "pistaA+pistaB@destino" → compases juntas
  for (const fila of grabacion.porCompas) {
    const porDestino = new Map();
    for (const [pista, datos] of Object.entries(fila.pistas || {})) {
      if (!suena(datos) || !destinoDe(datos)) continue;
      (porDestino.get(destinoDe(datos)) || porDestino.set(destinoDe(datos), []).get(destinoDe(datos))).push(pista);
    }
    for (const [destino, pistas] of porDestino) {
      if (pistas.length < 2) continue;
      const clave = `${pistas.sort().join('+')}@${destino}`;
      parejas.set(clave, (parejas.get(clave) || 0) + 1);
    }
  }
  return parejas;
}

module.exports = {
  nombre: 'timbre',
  pregunta: '¿dos pistas suenan a la vez con el mismo instrumento?',
  medir,
  leer(grabacion) {
    // EL DOBLE DEL RIFF NO ES UN DUPLICADO (2026-10-06). En las bandas, `instrument` es la segunda guitarra que
    // DOBLA el riff de la rítmica (SegundaGuitarraDobla): sonar como una sola voz más gorda es su trabajo, el
    // muro de guitarras. Se informa, no se acusa — si no, cada censo de banda lo cuenta y tapa lo que importa.
    const generadores = grabacion.generadoresPorPista || {};
    const esDobleDelRiff = (pistas) => pistas === 'guitar_rhythm+instrument'
      && Object.keys(generadores.instrument || {}).some((nombre) => /SegundaGuitarraDobla/.test(nombre));
    // EL CUADRO Y LA SECCIÓN TAMPOCO (2026-10-27): dos guitarras españolas en flamenco (rítmica + solista) o dos
    // trompas en cinematic (sección + segunda voz) son instrumentos REALES tocando juntos, como en una banda; lo que se
    // suma en fase y se oye como una sola voz son dos SINTES iguales. Un banco real en una pista de sección o de
    // acompañamiento de cuerda/guitarra se informa, no se acusa.
    const PISTAS_DE_SECCION = /^(guitar_rhythm|brass|winds|strings|flute)$/;
    const esBancoReal = (pista) => (grabacion.porCompas || []).some((fila) => ((fila.pistas || {})[pista] || {}).resuelto?.kind === 'real-bank');
    const esSeccionReal = (pistas) => pistas.split('+').some((pista) => PISTAS_DE_SECCION.test(pista) && esBancoReal(pista));
    return [...medir(grabacion)]
      .filter(([, compases]) => compases >= COMPASES_MINIMOS)
      .map(([clave, compases]) => {
        const [pistas, destino] = clave.split('@');
        const doble = esDobleDelRiff(pistas);
        const seccion = !doble && esSeccionReal(pistas);
        return { clase: 'TIMBRE-DUPLICADO', pista: pistas, informativo: (doble || seccion) || undefined,
          detalle: `suenan juntas con "${destino}" en ${compases} compases: ${doble ? 'el doble del riff, a propósito' : (seccion ? 'cuadro o sección de instrumento real, a propósito' : 'se oyen como una sola voz')}` };
      });
  },
  autoprueba() {
    const { grabacionSintetica } = require('./resumen-por-pista');
    const organo = { instrumento: 'organ', resuelto: { source: 'map', kind: 'synth', destino: 'organ' } };
    const piano = { instrumento: 'piano', resuelto: { source: 'map', kind: 'real-bank', destino: 'piano' } };
    const duplicada = module.exports.leer(grabacionSintetica({ pistasDelCompas: () => ({ chords: organo, lead: organo, bass: piano }) }));
    const distinta = module.exports.leer(grabacionSintetica({ pistasDelCompas: () => ({ chords: organo, lead: piano }) }));
    const ok = duplicada.some((hallazgo) => hallazgo.pista === 'chords+lead') && !distinta.length;
    return { ok, detalle: `acordes y lead con órgano → ${duplicada.map((h) => `${h.clase}:${h.pista}`).join(' ') || 'limpia'} · órgano y piano → ${distinta.length ? 'acusa' : 'limpia'}` };
  },
};

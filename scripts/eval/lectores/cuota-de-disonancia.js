/**
 * LECTOR "cuota-de-disonancia" — ¿cuántos roces ESCRITOS (preparados y resueltos) caben por frase, y es la dosis del
 * género? (2026-11-03, PLAN-DIEZ 3.4)
 * ================================================================================================
 * `expresion` cuenta el % de notas en la parte que son no-acordes resueltos; aquí ese mismo recuento se pasa a
 * GESTOS POR FRASE de cuatro compases, que es como un músico raciona la tensión: un 4-3 en la cadencia, una apoyatura
 * en el segundo compás. Y se juzga contra la familia: donde el retardo es idioma (iglesia, cámara, jazz, soul) una
 * frase sin ninguno es plana; en club o punk, más de uno por frase es una línea que no sabe dónde está el acorde.
 *
 *   CUOTA-CORTA     género de roce escrito con < 0,75 gestos resueltos por frase
 *   CUOTA-DE-MAS    género de club/punk con > 1 gesto resuelto por frase
 *   DISONANCIA      informativo: gestos resueltos por frase, % sin resolver
 * Franjas PROVISIONALES (2026-11-03): salen de la cuota del motor (disonancia-expresiva.js), no de un corpus.
 */
'use strict';
const expresion = require('./expresion');

const GENEROS_DE_ROCE_ESCRITO = /^(classical|orchestral|jazz|soul|gospel|rnb)$/;
const GENEROS_SIN_ROCE = /^(techno|hardtechno|minimal|house|techhouse|acid|gabber|hardcore|punk|dubstep|drumandbass)$/;
const MINIMO_POR_FRASE = 0.75;
const MAXIMO_POR_FRASE = 1;
const COMPASES_POR_FRASE = 4;

function medir(grabacion) {
  const medida = expresion.medir(grabacion);
  const frases = Math.max(1, (grabacion.porCompas || []).length / COMPASES_POR_FRASE);
  return { ...medida, porFrase: (medida.resueltas * medida.enLaParte) / frases };
}

module.exports = {
  nombre: 'cuota-de-disonancia',
  pregunta: '¿cuántos roces preparados y resueltos caben por frase, y es la dosis del género?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (medida.enLaParte < 20) return [];
    const genero = String(grabacion.generoMotor || grabacion.genero || '').toLowerCase();
    const hallazgos = [];
    const detalle = `${medida.porFrase.toFixed(2)} gestos resueltos por frase · sin resolver ${Math.round(100 * medida.sinResolver)} %`;
    if (GENEROS_DE_ROCE_ESCRITO.test(genero) && medida.porFrase < MINIMO_POR_FRASE) hallazgos.push({ clase: 'CUOTA-CORTA', pista: 'solista', detalle });
    if (GENEROS_SIN_ROCE.test(genero) && medida.porFrase > MAXIMO_POR_FRASE) hallazgos.push({ clase: 'CUOTA-DE-MAS', pista: 'solista', detalle });
    hallazgos.push({ clase: 'DISONANCIA', pista: 'solista', informativo: true, detalle });
    return hallazgos;
  },
  // Control: la misma línea toda de acorde en clásica (corta), con un 4-3 por compás en clásica (cumple) y en techno
  // (de más).
  autoprueba() {
    const doMayor = [0, 2, 4, 5, 7, 9, 11];
    const grabacion = (genero, notas) => ({ genero, leadDeLaCara: 'lead', porCompas: Array.from({ length: 16 }, () => ({ armonia: { clases: doMayor, raizAcorde: 0 }, raices: { lead: 0 }, notas: { lead: notas } })) });
    const clases = (genero, notas) => module.exports.leer(grabacion(genero, notas)).filter((h) => !h.informativo).map((h) => h.clase).join('+') || 'limpia';
    const soloAcorde = [[0, 60, 4, 90], [4, 64, 4, 90], [8, 67, 4, 90], [12, 64, 4, 90]];
    const conRetardo = [[0, 65, 2, 90], [2, 64, 2, 80], [4, 67, 4, 90], [8, 72, 4, 90], [12, 67, 4, 90]];
    const corta = clases('classical', soloAcorde);
    const cumple = clases('classical', conRetardo);
    const deMas = clases('techno', conRetardo);
    const ok = corta === 'CUOTA-CORTA' && cumple === 'limpia' && deMas === 'CUOTA-DE-MAS';
    return { ok, detalle: `clásica sin roces → ${corta} · clásica con un 4-3 por compás → ${cumple} · techno con lo mismo → ${deMas}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} cuota-de-disonancia: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }

/**
 * LECTOR "escucha-del-solista" — ¿el acompañamiento escuchó al lead que suena, o se escribió antes que él? (2026-11-06)
 * ================================================================================================
 * PLAN-PARTITURA-VERTICAL §1.19 y §1.21 (requisito para un rehecho: la partitura, independiente del orden de
 * regeneración). EnsembleListening hace que el acompañamiento deje hueco donde el solista corre y vaya con él en el
 * arranque de frase, leyendo el clip del lead de su compás. Medido el 11-06: el 40-59 % de los clips de acompañamiento de
 * pop, soul, funk y country se escribían ANTES que su lead y no tenían a quién escuchar (lo arregló el aviso del solista,
 * avisarALosQueEscuchan, regenerándolos). El arnés graba por compás, de cada pista que suena, qué dice
 * EnsembleListening.estadoDeLaEscucha: 'definitivo', 'sin-lead-entonces' u 'otra-version'.
 *
 *   ESCUCHA-ANTES-DEL-LEAD  más del 10 % de los compases de acompañamiento con lead no escucharon al lead que suena
 *                           (con ≥ 16 compases medidos): el orden de regeneración vuelve a decidir lo que suena.
 *   ESCUCHA                 informativo: el reparto, para comparar A/B.
 *   npm run censo -- --lectores=escucha-del-solista --genres=pop,soul,funk,country
 * Síntomas: «la banda no escucha al solista», «el acompañamiento tapa la frase», orden de regeneración, partitura que
 * depende del orden.
 */
'use strict';

const COMPASES_MINIMOS = 16;
const SIN_ESCUCHAR_MAXIMO = 0.1;

function medir(grabacion) {
  const total = { definitivo: 0, 'sin-lead-entonces': 0, 'otra-version': 0 };
  const porPista = {};
  for (const fila of grabacion.porCompas || []) {
    for (const [pista, estado] of Object.entries(fila.escucha || {})) {
      if (!(estado in total)) continue;
      total[estado] += 1;
      const ficha = porPista[pista] || (porPista[pista] = { definitivo: 0, 'sin-lead-entonces': 0, 'otra-version': 0 });
      ficha[estado] += 1;
    }
  }
  return { total, porPista };
}

module.exports = {
  nombre: 'escucha-del-solista',
  pregunta: '¿el acompañamiento escuchó al lead que suena, o se escribió antes que él?',
  medir,
  leer(grabacion) {
    const { total, porPista } = medir(grabacion);
    const medidos = total.definitivo + total['sin-lead-entonces'] + total['otra-version'];
    if (medidos < COMPASES_MINIMOS) return [];
    const sinEscuchar = total['sin-lead-entonces'] + total['otra-version'];
    const pct = (parte) => Math.round((100 * parte) / medidos);
    const peores = Object.entries(porPista)
      .map(([pista, ficha]) => [pista, ficha['sin-lead-entonces'] + ficha['otra-version']])
      .filter(([, cuantos]) => cuantos > 0).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([pista, cuantos]) => `${pista} ${cuantos}`).join(', ');
    return [{
      clase: sinEscuchar / medidos > SIN_ESCUCHAR_MAXIMO ? 'ESCUCHA-ANTES-DEL-LEAD' : 'ESCUCHA',
      pista: '(acompañamiento)',
      detalle: `${medidos} compases de acompañamiento con lead: al definitivo ${pct(total.definitivo)} % · antes del lead ${pct(total['sin-lead-entonces'])} % · a otra versión ${pct(total['otra-version'])} %${peores ? ` (sin escuchar: ${peores})` : ''}`,
    }];
  },
  // Control de la propia vara: una canción donde todo escuchó al definitivo no se acusa; una con la mitad escrita antes
  // del lead, sí.
  autoprueba() {
    const grabacion = (estado) => ({ porCompas: Array.from({ length: 40 }, (_, compas) => ({ escucha: { keys: estado(compas), pad: 'definitivo' } })) });
    const bien = (module.exports.leer(grabacion(() => 'definitivo'))[0] || {}).clase;
    const antes = (module.exports.leer(grabacion((compas) => (compas % 2 ? 'sin-lead-entonces' : 'definitivo')))[0] || {}).clase;
    return { ok: bien === 'ESCUCHA' && antes === 'ESCUCHA-ANTES-DEL-LEAD', detalle: `todo al definitivo → ${bien} · la mitad de keys antes del lead → ${antes}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} escucha-del-solista: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}

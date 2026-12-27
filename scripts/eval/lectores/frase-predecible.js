/**
 * LECTOR "frase-predecible" — ¿se sabe de antemano dónde ataca el solista? (2026-11-06)
 * ================================================================================================
 * PLAN-PARTITURA-VERTICAL §1.19 y §1.21. Para que el acompañamiento deje sitio al solista sin depender del orden de
 * regeneración (y para un compositor que produzca la partitura entera por delante), hay que poder decir DÓNDE va a atacar
 * el solista antes de escribir su clip. El candidato natural es el tema de la partitura en la posición del compás en el
 * período (PartituraDeCancion + PeriodoDelSolista.posicionEnElPeriodo): el arnés graba esos ataques por compás
 * (`ataquesDelTema`) y aquí se comparan con los que el lead toca de verdad.
 * Medido el 11-06 (1 canción × 96): en la banda predice el 72-90 % de los ataques reales (country 90); en el club, classical
 * y celtic, el 35-58 %.
 *
 *   FRASE-IMPREVISIBLE  menos del 60 % de los ataques reales del solista están en el tema de su posición (con ≥ 24 compases
 *                       con lead): ahí la «frase en pasos absolutos» no sale del tema, hay que escribirla aparte.
 *   FRASE-PREDECIBLE    informativo: ataques previstos que suenan, ataques reales previstos y compases idénticos.
 *   npm run censo -- --lectores=frase-predecible --genres=pop,country,trance
 * Síntomas: «¿podemos saber la melodía antes?», huecos del solista de antemano, partitura por delante, F4.3.
 */
'use strict';

const PISTAS_SOLISTAS = ['lead', 'melody', 'guitar_lead'];
const COMPASES_MINIMOS = 24;
const PREVISTOS_MINIMO = 0.6;

function medir(grabacion) {
  const filas = grabacion.porCompas || [];
  const pista = (grabacion.leadDeLaCara && filas.some((fila) => ((fila.notas || {})[grabacion.leadDeLaCara] || []).length))
    ? grabacion.leadDeLaCara
    : PISTAS_SOLISTAS.find((candidata) => filas.some((fila) => ((fila.notas || {})[candidata] || []).length));
  const total = { pista, compasesConLead: 0, previstos: 0, reales: 0, acertados: 0, identicos: 0 };
  if (!pista) return total;
  for (const fila of filas) {
    if (!Array.isArray(fila.ataquesDelTema)) continue;
    const reales = new Set(((fila.notas || {})[pista] || []).map(([paso]) => Math.round(paso)));
    if (!reales.size) continue;
    const previstos = new Set(fila.ataquesDelTema);
    total.compasesConLead += 1;
    total.previstos += previstos.size;
    total.reales += reales.size;
    for (const paso of previstos) if (reales.has(paso)) total.acertados += 1;
    if (reales.size === previstos.size && [...reales].every((paso) => previstos.has(paso))) total.identicos += 1;
  }
  return total;
}

module.exports = {
  nombre: 'frase-predecible',
  pregunta: '¿se sabe de antemano dónde ataca el solista (el tema en su posición del período)?',
  medir,
  leer(grabacion) {
    const total = medir(grabacion);
    if (!total.pista || total.compasesConLead < COMPASES_MINIMOS) return [];
    const pct = (parte, de) => (de ? Math.round((100 * parte) / de) : 0);
    const realesPrevistos = total.reales ? total.acertados / total.reales : 0;
    return [{
      clase: realesPrevistos < PREVISTOS_MINIMO ? 'FRASE-IMPREVISIBLE' : 'FRASE-PREDECIBLE',
      pista: total.pista,
      detalle: `${total.compasesConLead} compases con lead · ataques reales previstos ${pct(total.acertados, total.reales)} % · previstos que suenan ${pct(total.acertados, total.previstos)} % · compases idénticos ${pct(total.identicos, total.compasesConLead)} %`,
    }];
  },
  // Control de la propia vara: un lead que toca el ritmo del tema es predecible; uno que toca otro, no.
  autoprueba() {
    const grabacion = (pasosDelLead) => ({ porCompas: Array.from({ length: 32 }, () => ({ ataquesDelTema: [0, 4, 8, 12], notas: { lead: pasosDelLead.map((paso) => [paso, 60, 2, 90]) } })) });
    const igual = (module.exports.leer(grabacion([0, 4, 8, 12]))[0] || {}).clase;
    const otro = (module.exports.leer(grabacion([2, 6, 10, 14]))[0] || {}).clase;
    return { ok: igual === 'FRASE-PREDECIBLE' && otro === 'FRASE-IMPREVISIBLE', detalle: `el ritmo del tema → ${igual} · otro ritmo → ${otro}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} frase-predecible: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}

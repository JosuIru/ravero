/**
 * LECTOR "vista-de-ticks" — ¿la vista en pasos de un clip en ticks dice lo mismo que sus ticks? (2026-11-05)
 * ================================================================================================
 * Fase 2 de la resolución en ticks (docs/desarrollo/nube-resolucion-en-ticks.md; PLAN-PARTITURA-VERTICAL §3 T1). Un
 * clip en ticks (ResolucionDeClip, 480 por negra) guarda su verdad en `startTick`/`durationTicks`, y `startStep`/
 * `durationSteps` son su VISTA, la que leen los ~1.800 sitios que aún piensan en pasos. Si una pasada de la cadena de
 * acabado mueve la nota en pasos (o copia `{ ...nota, startStep }` con ticks viejos), lo que se oye ya no es lo que dicen
 * sus ticks. El arnés graba por compás cuántas notas de clips en ticks tienen la vista desincronizada
 * (ResolucionDeClip.vistaDesincronizada); aquí se acusa:
 *
 *   VISTA-DESINCRONIZADA   una pista con al menos una nota de clip en ticks cuya vista no coincide con sus ticks.
 *
 * Hoy no hay escritores en ticks: el lector sale limpio por construcción. Es la vara del primer escritor migrado (fase
 * 3): cada uno debe dejar esto en 0 al final de la cadena.
 *   npm run censo -- --lectores=vista-de-ticks --genres=gypsyswing
 * Síntomas: «la nota suena en otro sitio que en el editor», el tresillo se redondea, ticks desincronizados.
 */
'use strict';

function medir(grabacion) {
  const porPista = {};
  for (const fila of grabacion.porCompas || []) {
    for (const [pista, cuantas] of Object.entries(fila.vistaDesincronizada || {})) {
      const ficha = porPista[pista] || (porPista[pista] = { notas: 0, compases: 0, primerCompas: null });
      ficha.notas += Number(cuantas) || 0;
      ficha.compases += 1;
      if (ficha.primerCompas === null) ficha.primerCompas = fila.compasAbsoluto ?? null;
    }
  }
  return porPista;
}

module.exports = {
  nombre: 'vista-de-ticks',
  pregunta: '¿la vista en pasos de los clips en ticks dice lo mismo que sus ticks?',
  medir,
  leer(grabacion) {
    return Object.entries(medir(grabacion)).filter(([, ficha]) => ficha.notas > 0).map(([pista, ficha]) => ({
      clase: 'VISTA-DESINCRONIZADA', pista,
      detalle: `${ficha.notas} nota(s) en ${ficha.compases} compás(es) con la vista movida respecto a sus ticks`
        + (ficha.primerCompas !== null ? ` (la primera en el compás ${ficha.primerCompas})` : ''),
    }));
  },
  // Control de la propia vara: una grabación sin clips en ticks no se acusa; una con dos notas desincronizadas, sí.
  autoprueba() {
    const limpia = { porCompas: Array.from({ length: 8 }, (_, compas) => ({ compasAbsoluto: compas, vistaDesincronizada: {} })) };
    const movida = { porCompas: Array.from({ length: 8 }, (_, compas) => ({ compasAbsoluto: compas, vistaDesincronizada: compas === 5 ? { lead: 2 } : {} })) };
    const enLaLimpia = module.exports.leer(limpia);
    const enLaMovida = module.exports.leer(movida);
    const ok = enLaLimpia.length === 0 && enLaMovida.length === 1 && enLaMovida[0].pista === 'lead';
    return { ok, detalle: `sin desincronizar → ${enLaLimpia.length ? enLaLimpia[0].clase : 'limpia'} · dos notas movidas en el compás 5 → ${enLaMovida.length ? enLaMovida[0].clase : 'limpia'}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} vista-de-ticks: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}

/**
 * LECTOR "caracter-de-la-musica" — ¿la partitura suena alegre o sombría? (2026-12-12)
 * ================================================================================================
 * El usuario, sobre dark: «pero los fraseos, las composiciones, ¿suenan como alegres? ¿puede ser?». Lo que hace que
 * una melodía suene alegre no es solo la escala: es el salto hacia arriba, la nota corta y rebotona, el registro
 * agudo, la tercera y la sexta mayores sobre la tónica, el acorde mayor. Por pista con alturas, sobre toda la canción
 * menos intro y outro:
 *   · mayores %   notas que caen en la 3.ª, 6.ª o 7.ª MAYOR de la tónica del compás (4, 9, 11 semitonos).
 *   · sombrias %  notas en la 2.ª menor, 3.ª menor, tritono o 6.ª menor (1, 3, 6, 8).
 *   · sube %      de los movimientos entre notas seguidas, cuántos van hacia arriba.
 *   · salto       tamaño medio del movimiento, en semitonos (grande = rebota).
 *   · notas/compás y registro medio (midi).
 * Y de la canción: su escala y qué parte de los compases lleva un acorde MAYOR (según la escala y la raíz del compás).
 * Informativo: no marca nada, describe. Para comparar géneros entre sí (dark frente a trance o house).
 *   npm run censo -- --lectores=caracter-de-la-musica --genres=dark,trance,house --canciones=3
 * Síntomas: «suena alegre», «no suena oscuro», «melodía demasiado alegre», carácter, modo, valencia.
 */
'use strict';

const clase = (valor) => ((Math.round(valor) % 12) + 12) % 12;
const GRADOS_MAYORES = new Set([4, 9, 11]);
const GRADOS_SOMBRIOS = new Set([1, 3, 6, 8]);

function leer(grabacion) {
  const porPista = {};
  const acordes = { compases: 0, mayores: 0 };
  const escalas = {};
  const muestras = {};
  for (const fila of grabacion.porCompas || []) {
    if (/intro|outro/.test(String(fila.fase || ''))) continue;
    const clasesDeLaEscala = fila.armonia && Array.isArray(fila.armonia.clases) ? fila.armonia.clases : null;
    const tonica = clasesDeLaEscala ? clasesDeLaEscala[0] : null;
    if (clasesDeLaEscala && Number.isFinite(fila.armonia.raizAcorde)) {
      acordes.compases += 1;
      escalas[fila.armonia.escala] = (escalas[fila.armonia.escala] || 0) + 1;
      if (clasesDeLaEscala.includes(clase(fila.armonia.raizAcorde + 4)) && !clasesDeLaEscala.includes(clase(fila.armonia.raizAcorde + 3))) acordes.mayores += 1;
    }
    for (const [pista, notas] of Object.entries(fila.notas || {})) {
      const claveDeMuestra = /groove/.test(String(fila.fase || '')) ? pista : /peak|break/.test(String(fila.fase || '')) ? `${pista}@${String(fila.fase).match(/peak|break/)[0]}` : null;
      if (claveDeMuestra && tonica !== null && notas.length && (muestras[claveDeMuestra] = muestras[claveDeMuestra] || []).length < 4) muestras[claveDeMuestra].push(notas.slice().sort((una, otra) => una[0] - otra[0]).map(([paso, altura]) => `${Math.round(paso)}:${clase(altura - tonica)}^${Math.floor(altura / 12) - 1}`).join(' '));
      const cuenta = porPista[pista] = porPista[pista] || { notas: 0, mayores: 0, sombrias: 0, conTonica: 0, suben: 0, movimientos: 0, salto: 0, altura: 0, compases: 0, anterior: null };
      if (!notas.length) continue;
      cuenta.compases += 1;
      for (const [, altura] of notas.slice().sort((una, otra) => una[0] - otra[0])) {
        cuenta.notas += 1; cuenta.altura += altura;
        if (tonica !== null) {
          cuenta.conTonica += 1;
          const grado = clase(altura - tonica);
          if (GRADOS_MAYORES.has(grado)) cuenta.mayores += 1;
          if (GRADOS_SOMBRIOS.has(grado)) cuenta.sombrias += 1;
        }
        if (cuenta.anterior !== null && altura !== cuenta.anterior) {
          cuenta.movimientos += 1; cuenta.salto += Math.abs(altura - cuenta.anterior);
          if (altura > cuenta.anterior) cuenta.suben += 1;
        }
        cuenta.anterior = altura;
      }
    }
  }
  const filas = Object.entries(porPista).filter(([, cuenta]) => cuenta.notas >= 8).map(([pista, cuenta]) => ({
    pista,
    mayoresPct: cuenta.conTonica ? Math.round((100 * cuenta.mayores) / cuenta.conTonica) : null,
    sombriasPct: cuenta.conTonica ? Math.round((100 * cuenta.sombrias) / cuenta.conTonica) : null,
    subePct: cuenta.movimientos ? Math.round((100 * cuenta.suben) / cuenta.movimientos) : null,
    salto: cuenta.movimientos ? Number((cuenta.salto / cuenta.movimientos).toFixed(1)) : null,
    notasPorCompas: Number((cuenta.notas / Math.max(1, cuenta.compases)).toFixed(1)),
    registro: Math.round(cuenta.altura / cuenta.notas),
  }));
  const acordesMayoresPct = acordes.compases ? Math.round((100 * acordes.mayores) / acordes.compases) : null;
  return [{ lector: 'caracter-de-la-musica', clase: 'CARACTER', pista: '(todas)', informativo: true, filas, acordesMayoresPct, escalas, muestras, detalle: `escala ${Object.keys(escalas).join('/')} · acordes mayores ${acordesMayoresPct} % · ` + filas.map((fila) => `${fila.pista} may ${fila.mayoresPct} somb ${fila.sombriasPct} sube ${fila.subePct} salto ${fila.salto} n/c ${fila.notasPorCompas} reg ${fila.registro}`).join(' · ') }];
}

module.exports = {
  nombre: 'caracter-de-la-musica',
  pregunta: '¿la partitura suena alegre o sombría? (grados mayores, acordes mayores, saltos hacia arriba, registro)',
  leer,
  autoprueba() {
    // Sembrado: tríadas MAYORES a tres golpes por compás, subiendo. Limpio: una quinta hueca con su segunda menor, tenida.
    const cancion = (notasDeAcordes) => ({ porCompas: Array.from({ length: 8 }, () => ({ fase: 'groove', armonia: { escala: 'phrygian', clases: [0, 1, 3, 5, 7, 8, 10], raizAcorde: 0 }, notas: { chords: notasDeAcordes } })) });
    const alegre = leer(cancion([0, 4, 8].flatMap((paso) => [[paso, 60], [paso, 64], [paso, 67]])))[0].filas[0];
    const sombria = leer(cancion([[0, 60], [0, 61], [0, 67]]))[0].filas[0];
    const ok = alegre.mayoresPct > 25 && alegre.notasPorCompas === 9 && sombria.mayoresPct === 0 && sombria.sombriasPct > 25 && sombria.notasPorCompas === 3;
    return { ok, detalle: `tríadas mayores a golpes → ${alegre.mayoresPct} % de notas mayores, ${alegre.notasPorCompas} notas/compás · quinta hueca con roce → ${sombria.mayoresPct} % mayores, ${sombria.sombriasPct} % sombrías` };
  },
};
if (require.main === module) { const resultado = module.exports.autoprueba(); console.log(`${resultado.ok ? '✓' : '✗'} caracter-de-la-musica: ${resultado.detalle}`); process.exit(resultado.ok ? 0 : 1); }

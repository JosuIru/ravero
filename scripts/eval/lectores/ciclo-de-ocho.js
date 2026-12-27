/**
 * LECTOR "ciclo-de-ocho" — ¿la armonía da la vuelta con la frase, o se desfasa de ella? (2026-12-22)
 * ================================================================================================
 * Once géneros (raggamuffin, trap, reggaeton, disco…) giraban la progresión cada SIETE compases contra frases de ocho:
 * el período de ocho acababa en tónica, igual que empieza, y una función lo «simplificaba» a siete
 * (periodoFundamentalDeGrados, refresh-managed-clip-midi.js). Ninguna vara lo vio en semanas: el juez cuenta
 * CUÁNTAS raíces suenan por ocho compases, no cada cuántos compases vuelven.
 *
 * Mide, con las notas de acordes y pad que sonaron, en qué fracción de compases el acorde es el mismo que hace N compases
 * (N = 5, 7 y 8; la intro no cuenta). Una canción sana gana a 8.
 *
 * Hallazgos:
 *   CICLO-COJO — a 5 o 7 compases coincide al menos el 45 % y le saca 20 puntos a la coincidencia a 8
 *
 * Uso: npm run censo -- --lectores=ciclo-de-ocho --genres=trap,disco --canciones=2
 */
'use strict';

const PISTAS_DE_ACORDE = ['chords', 'pad'];
const RETARDOS_COJOS = [5, 7];
const COINCIDENCIA_MINIMA = 0.45;
const VENTAJA_MINIMA = 0.2;
const COMPASES_DE_INTRO = 8;
const PAREJAS_MINIMAS = 24;
const MISMO_ACORDE = 0.75;

function acordesPorCompas(grabacion) {
  return (grabacion.porCompas || []).slice(COMPASES_DE_INTRO).map((fila) => {
    const clases = new Set();
    for (const pista of PISTAS_DE_ACORDE) for (const nota of (fila.notas && fila.notas[pista]) || []) clases.add(((nota[1] % 12) + 12) % 12);
    return clases.size >= 2 ? clases : null;
  });
}

function parecido(unAcorde, otroAcorde) {
  let comunes = 0;
  for (const clase of unAcorde) if (otroAcorde.has(clase)) comunes += 1;
  return comunes / Math.max(unAcorde.size, otroAcorde.size);
}

function coincidenciaA(acordes, retardo) {
  let parejas = 0; let iguales = 0;
  for (let compas = 0; compas + retardo < acordes.length; compas += 1) {
    if (!acordes[compas] || !acordes[compas + retardo]) continue;
    parejas += 1;
    if (parecido(acordes[compas], acordes[compas + retardo]) >= MISMO_ACORDE) iguales += 1;
  }
  return parejas >= PAREJAS_MINIMAS ? iguales / parejas : null;
}

function leer(grabacion) {
  const acordes = acordesPorCompas(grabacion);
  const aOcho = coincidenciaA(acordes, 8);
  if (aOcho === null) return [];
  const porcentaje = (fraccion) => `${Math.round(fraccion * 100)} %`;
  return RETARDOS_COJOS.map((retardo) => ({ retardo, coincidencia: coincidenciaA(acordes, retardo) }))
    .filter(({ coincidencia }) => coincidencia !== null && coincidencia >= COINCIDENCIA_MINIMA && coincidencia - aOcho >= VENTAJA_MINIMA)
    .map(({ retardo, coincidencia }) => ({ clase: 'CICLO-COJO', pista: '(armonía)',
      detalle: `el acorde vuelve cada ${retardo} compases (${porcentaje(coincidencia)}) y no cada 8 (${porcentaje(aOcho)})` }));
}

function cancionDePrueba(raices) {
  return { porCompas: Array.from({ length: 64 }, (_vacio, compas) => {
    const raiz = 60 + raices[compas % raices.length];
    return { notas: { chords: [[0, raiz, 16], [0, raiz + 4, 16], [0, raiz + 7, 16]] } };
  }) };
}

module.exports = {
  nombre: 'ciclo-de-ocho',
  pregunta: '¿la progresión da la vuelta con la frase de ocho compases, o se desfasa de ella?',
  leer,
  // CONTROL DE LA PROPIA VARA: el período de ocho con cadencia y el mismo recortado a siete (el fallo real del 12-22).
  autoprueba() {
    const sana = leer(cancionDePrueba([0, 8, 5, 10, 0, 8, 7, 0]));
    const coja = leer(cancionDePrueba([0, 8, 5, 10, 0, 8, 7]));
    return { ok: sana.length === 0 && coja.some((hallazgo) => hallazgo.clase === 'CICLO-COJO'),
      detalle: `período de ocho: ${sana.length} hallazgos · de siete: ${coja.map((hallazgo) => hallazgo.detalle).join(' · ') || 'ninguno'}` };
  },
};

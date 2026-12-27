/**
 * LECTOR "expresion" — ¿el solista se permite NO-ACORDES en la parte, preparados y resueltos? (2026-10-16)
 * ================================================================================================
 * `apoyo-del-solista` castiga al solista que no apoya en el acorde. Este mide lo contrario, que es donde
 * vive la expresión: la apoyatura, el 4-3, la 9-8, el retardo — una nota AJENA al acorde en tiempo fuerte
 * que llega por paso (o por salto preparado) y RESUELVE por paso a una nota del acorde. La auditoría del
 * 10-16 vio que `FuerteEsAcorde` cuadra toda nota fuerte al acorde y deja una sola apoyatura por canción
 * (el escalofrío del clímax): correcto, pero sin tensión. Un músico raciona la disonancia; no la prohíbe.
 *
 *   SIN-EXPRESION      < 2 % de las notas en la parte son no-acordes resueltos (con ≥ 40 notas en la parte)
 *   ROCE-SIN-RESOLVER  > 15 % de las notas en la parte son no-acordes que NO resuelven por paso
 *   EXPRESION          informativo: % preparadas y resueltas, % sin resolver
 * El acorde de cada compás es el que SUENA en el acompañamiento armónico (ver acordeQueSuena); la escala, de respaldo.
 * Franja PROVISIONAL (franjas.json): 5-12 % resueltas según género; se derivará de JSB/Nottingham.
 */
'use strict';

const { acordeDeLaEscala } = require('../../lib/acorde-de-la-escala.js');

const PASOS_POR_PARTE = 4;
const NOTAS_MINIMAS = 40;
const PISTAS_SOLISTAS = ['lead', 'melody', 'guitar_lead', 'vocal'];

// APILAR TERCERAS SOLO TIENE SENTIDO EN SIETE NOTAS (2026-10-17, jazz modal): la regla vive en scripts/lib/acorde-de-la-escala.js.
const notasDelAcorde = (raiz, clasesDeEscala) => acordeDeLaEscala(raiz, clasesDeEscala);
// EL ACORDE QUE SUENA, NO EL QUE DICE LA ESCALA (2026-10-17). Apilar terceras de la escala fallaba donde la armonía
// no es diatónica: el dominante del blues y del soul (la 3.ª mayor y la b7 contaban como roce), la escala de blues de
// ocho notas del jazz modal (49 % de «roces» que eran 3, 5 y b7). Si el acompañamiento armónico del compás suena tres
// clases o más, el acorde son esas clases más la raíz y la 5.ª (las tensiones del voicing son del acorde); si no, la escala.
const PISTAS_DE_ACORDE = /^(keys|chords|pad|synth_pad|guitar_rhythm2?|organ|piano|rhodes|comping)$/;
function acordeQueSuena(fila, solistaDelCompas, raiz) {
  const clases = new Set();
  for (const [pista, notas] of Object.entries(fila.notas || {})) {
    if (pista === solistaDelCompas || !PISTAS_DE_ACORDE.test(pista)) continue;
    for (const [, altura] of notas || []) if (Number.isFinite(altura)) clases.add(((altura % 12) + 12) % 12);
  }
  if (clases.size < 3) return null;
  // La raíz y la 5.ª justa son del acorde aunque el voicing no las toque (el piano de jazz y de soul las omite: 3-7-9),
  // salvo que suene la 5.ª disminuida.
  clases.add(raiz);
  if (!clases.has((raiz + 6) % 12)) clases.add((raiz + 7) % 12);
  return clases;
}
const solista = (grabacion, fila) => (grabacion.leadDeLaCara && (fila.notas || {})[grabacion.leadDeLaCara]) ? grabacion.leadDeLaCara
  : PISTAS_SOLISTAS.find((pista) => ((fila.notas || {})[pista] || []).length > 0) || null;

function medir(grabacion) {
  // La línea entera del solista, en pasos absolutos, con el acorde vigente en cada nota.
  const linea = [];
  (grabacion.porCompas || []).forEach((fila, compas) => {
    if (!fila.armonia || !Array.isArray(fila.armonia.clases)) return;
    const pista = solista(grabacion, fila);
    if (!pista) return;
    const raiz = Number.isFinite((fila.raices || {})[pista]) ? ((fila.raices[pista] % 12) + 12) % 12 : fila.armonia.raizAcorde;
    const acorde = acordeQueSuena(fila, pista, raiz) || notasDelAcorde(raiz, fila.armonia.clases);
    // LA TERCERA PICANTE (2026-10-22, flamenco). Sobre la tónica frigia el guitarrista toca el acorde mayor y la falseta
    // canta la 3ª menor encima, bajando 4-♭3-♭2-1: es el idioma (el generador la pone a propósito), no un roce.
    const clases = fila.armonia.clases;
    const tonicaFrigia = raiz === ((clases[0] % 12) + 12) % 12 && [1, 3, 8].every((salto) => clases.includes((raiz + salto) % 12));
    if (tonicaFrigia) acorde.add((raiz + 3) % 12);
    for (const [paso, altura] of (fila.notas[pista] || []).slice().sort((a, b) => a[0] - b[0])) {
      if (Number.isFinite(altura)) linea.push({ inicio: compas * 16 + paso, altura, fuerte: paso % PASOS_POR_PARTE === 0, acorde });
    }
  });
  let enLaParte = 0; let resueltas = 0; let sinResolver = 0;
  for (let indice = 0; indice < linea.length; indice += 1) {
    const nota = linea[indice];
    if (!nota.fuerte) continue;
    enLaParte += 1;
    if (nota.acorde.has(((nota.altura % 12) + 12) % 12)) continue;
    const siguiente = linea[indice + 1];
    const resuelve = siguiente && Math.abs(siguiente.altura - nota.altura) <= 2 && siguiente.altura !== nota.altura
      && siguiente.acorde.has(((siguiente.altura % 12) + 12) % 12);
    if (resuelve) resueltas += 1; else sinResolver += 1;
  }
  return { enLaParte, resueltas: enLaParte ? resueltas / enLaParte : 0, sinResolver: enLaParte ? sinResolver / enLaParte : 0 };
}
const porcentaje = (p) => `${Math.round(100 * p)} %`;

module.exports = {
  nombre: 'expresion',
  pregunta: '¿el solista se permite no-acordes en la parte, preparados y resueltos (apoyatura, 4-3, 9-8)?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (medida.enLaParte < NOTAS_MINIMAS) return [];
    const hallazgos = [];
    if (medida.resueltas < 0.02) hallazgos.push({ clase: 'SIN-EXPRESION', pista: 'solista', detalle: `${porcentaje(medida.resueltas)} de ${medida.enLaParte} notas en la parte son no-acordes resueltos` });
    if (medida.sinResolver > 0.15) hallazgos.push({ clase: 'ROCE-SIN-RESOLVER', pista: 'solista', detalle: `${porcentaje(medida.sinResolver)} de notas fuertes ajenas al acorde que no resuelven por paso` });
    hallazgos.push({ clase: 'EXPRESION', pista: 'solista', informativo: true, detalle: `resueltas ${porcentaje(medida.resueltas)} · sin resolver ${porcentaje(medida.sinResolver)} · en la parte ${medida.enLaParte}` });
    return hallazgos;
  },
  // Control: una línea toda de acorde (sin expresión) frente a una con apoyatura 4-3 en cada parte, frente a
  // una que pisa la 2ª en la parte y se queda ahí (roce sin resolver).
  autoprueba() {
    const doMayor = [0, 2, 4, 5, 7, 9, 11];
    const grabacion = (notas) => ({ leadDeLaCara: 'lead', porCompas: Array.from({ length: 12 }, () => ({ armonia: { clases: doMayor, raizAcorde: 0 }, raices: { lead: 0 }, notas: { lead: notas } })) });
    const clases = (notas) => module.exports.leer(grabacion(notas)).filter((h) => !h.informativo).map((h) => h.clase).join('+') || 'limpia';
    const soloAcorde = clases([[0, 60, 2, 90], [4, 64, 2, 90], [8, 67, 2, 90], [12, 64, 2, 90]]);
    const conApoyatura = clases([[0, 65, 1, 90], [2, 64, 2, 90], [4, 62, 1, 90], [6, 60, 2, 90], [8, 69, 1, 90], [10, 67, 2, 90], [12, 65, 1, 90], [14, 64, 2, 90]]);
    const roce = clases([[0, 62, 4, 90], [4, 62, 4, 90], [8, 69, 4, 90], [12, 69, 4, 90]]);
    const ok = soloAcorde === 'SIN-EXPRESION' && conApoyatura === 'limpia' && roce.includes('ROCE-SIN-RESOLVER');
    return { ok, detalle: `solo acorde → ${soloAcorde} · apoyaturas → ${conApoyatura} · pisa la 2ª → ${roce}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} expresion: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }

/**
 * LECTOR "reparto" — ¿las voces que suenan juntas viven en tesituras distintas, o se pisan la misma franja? (2026-10-24)
 * ================================================================================================
 * F3 del plan de la partitura vertical. Un arreglista reparte el espectro: el bajo abajo, el colchón en medio, la voz
 * (o el solista) arriba y su propia franja. Si el teclado y la guitarra solista tocan en la misma octava, no compiten
 * por el hueco rítmico sino por la misma banda, y sale la masa turbia del «todo suena a la vez». El caso que lo pidió
 * (PLAN-DIEZ, 10-20): en rock, el teclado (62-74) y el segundo atril (64-76) dentro de la guitarra solista (55-74).
 * Por cada compás y cada pareja (solista, acompañante) que suenan a la vez se toma la franja central de cada uno
 * (percentiles 20-80 de sus alturas en el compás) y se mide qué parte de la franja del acompañante cae dentro de la del
 * solista.
 *
 *   SE-PISAN    el acompañante tiene más de la mitad de su franja dentro de la del solista en > 40 % de los compases
 *               que comparten (con ≥ 12). UMBRAL PROVISIONAL: un acompañamiento que cruza a ratos la voz es normal; vivir
 *               dentro de ella, no.
 *   REPARTO     informativo por pareja: % de compases pisados.
 * El solista es el `leadDeLaCara` o la primera pista solista con notas; el bajo y la percusión no cuentan.
 */
'use strict';

const PISTAS_SOLISTAS = ['lead', 'melody', 'guitar_lead', 'vocal'];
const ACOMPANANTES = /^(keys|chords|pad|synth_pad|guitar_rhythm2?|organ|piano|rhodes|strings|synth_stab|instrument|brass|arp)$/;
const COMPASES_MINIMOS = 12;

function franja(notas) {
  const alturas = (notas || []).map((nota) => Number(nota[1])).filter(Number.isFinite).sort((a, b) => a - b);
  if (alturas.length < 2) return null;
  const en = (p) => alturas[Math.min(alturas.length - 1, Math.floor(p * alturas.length))];
  return { min: en(0.2), max: Math.max(en(0.8), en(0.2) + 1) };
}

function medir(grabacion) {
  const porPareja = {};
  for (const fila of grabacion.porCompas || []) {
    const notas = fila.notas || {};
    const solista = (grabacion.leadDeLaCara && (notas[grabacion.leadDeLaCara] || []).length) ? grabacion.leadDeLaCara
      : PISTAS_SOLISTAS.find((pista) => (notas[pista] || []).length);
    if (!solista) continue;
    const delSolista = franja(notas[solista]);
    if (!delSolista) continue;
    for (const [pista, lista] of Object.entries(notas)) {
      if (pista === solista || !ACOMPANANTES.test(pista)) continue;
      const delAcompanante = franja(lista);
      if (!delAcompanante) continue;
      const dentro = Math.max(0, Math.min(delSolista.max, delAcompanante.max) - Math.max(delSolista.min, delAcompanante.min));
      const pisa = dentro / Math.max(1, delAcompanante.max - delAcompanante.min) > 0.5;
      const clave = `${pista}/${solista}`;
      const cuenta = porPareja[clave] || (porPareja[clave] = { compases: 0, pisados: 0 });
      cuenta.compases += 1;
      if (pisa) cuenta.pisados += 1;
    }
  }
  return porPareja;
}

module.exports = {
  nombre: 'reparto',
  pregunta: '¿los acompañantes viven en su franja, o se meten en la del solista?',
  medir,
  leer(grabacion) {
    const hallazgos = [];
    for (const [pareja, cuenta] of Object.entries(medir(grabacion))) {
      if (cuenta.compases < COMPASES_MINIMOS) continue;
      const proporcion = cuenta.pisados / cuenta.compases;
      const detalle = `${Math.round(100 * proporcion)} % de ${cuenta.compases} compases dentro de la franja del solista`;
      if (proporcion > 0.4) hallazgos.push({ clase: 'SE-PISAN', pista: pareja, detalle });
      hallazgos.push({ clase: 'REPARTO', pista: pareja, informativo: true, detalle });
    }
    return hallazgos;
  },
  // Control: teclado en 60-67 con el solista en 60-72 (se pisan) frente al teclado en 48-55 (debajo, limpio).
  autoprueba() {
    const grabacion = (teclado) => ({ leadDeLaCara: 'lead', porCompas: Array.from({ length: 16 }, () => ({ notas: { lead: [[0, 60, 2, 90], [4, 64, 2, 90], [8, 67, 2, 90], [12, 72, 2, 90]], keys: teclado.map((altura, i) => [i * 4, altura, 4, 70]) } })) });
    const clases = (teclado) => module.exports.leer(grabacion(teclado)).filter((h) => !h.informativo).map((h) => h.clase).join('+') || 'limpia';
    const pisa = clases([60, 64, 67, 64]);
    const debajo = clases([48, 52, 55, 52]);
    const ok = pisa === 'SE-PISAN' && debajo === 'limpia';
    return { ok, detalle: `teclado dentro del solista → ${pisa} · teclado debajo → ${debajo}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} reparto: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }

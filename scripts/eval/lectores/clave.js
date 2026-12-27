/**
 * LECTOR "clave" — ¿la clave manda en la salsa, o solo pesa en el volumen? (2026-11-03)
 * ================================================================================================
 * PLAN-DIEZ F7.3: «la clave mueve notas (montuno anticipado, tumbao que deja libre el 1)». La rejilla de clave
 * (`clave` del arnés, de clave-grid: ciclo de dos compases, lado «3» = 0·6·12, lado «2» = 4·8) es la ley; esto mira
 * si las notas la obedecen:
 *   · LADO: golpes fuertes (velocidad del cuartil alto de su pista, y el bombo = la tumba de la conga) que caen en
 *     el golpe que solo tiene el OTRO lado (el «y» del 2 en un compás del lado 2, el 3 en uno del lado 3). El bajo
 *     no se juzga aquí: el tumbao toca el «y» del 2 y el 4 en los dos compases del ciclo, es neutro a la clave.
 *   · ANTICIPACIÓN: en cada cambio de acorde, ¿el montuno (keys, guitar_rhythm) toca la raíz del acorde nuevo en la
 *     última corchea del compás anterior (pasos 14-15)? ¿y el bajo, en el 4 o su «y» (12-15)?
 *   · EL 1 DEL BAJO: compases con bajo cuyo primer tiempo queda sin ataque (el tumbao lo deja libre).
 *   CLAVE-CONTRARIA       más del 10 % de los golpes fuertes de una pista, en el lado equivocado.
 *   MONTUNO-SIN-ANTICIPAR menos de la mitad de los cambios de acorde anticipados por el montuno.
 *   TUMBAO-SIN-ANTICIPAR  ídem para el bajo.   ·   TUMBAO-EN-EL-UNO  el bajo ataca el 1 en más de la mitad de compases.
 * Uso: npm run censo -- --lectores=clave --genres=salsa --canciones=3
 */
'use strict';

const PISTAS = /^(keys|guitar_rhythm|brass|guitar_lead|lead|instrument)$/;
const MONTUNO = /^(keys|guitar_rhythm)$/;
const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
const LADO_TRES = [0, 6, 12];
const LADO_DOS = [4, 8];
// Lo que DISTINGUE un lado del otro: el «y» del 2 (paso 6) es solo del lado 3 y el 3 (paso 8) solo del lado 2. El 1,
// el 2 y el 4 son neutros (el slap en el 2 y los abiertos en el 4 de la conga se tocan igual en los dos compases).
const SOLO_DEL_LADO_TRES = [6];
const SOLO_DEL_LADO_DOS = [8];

function medir(grabacion) {
  const filas = (grabacion.porCompas || []).filter((fila) => Array.isArray(fila.clave));
  const lado = { golpes: {}, contrarios: {} };
  const velocidades = {};
  for (const fila of filas) for (const [pista, notas] of Object.entries(fila.notas || {})) if (PISTAS.test(pista)) for (const nota of notas) (velocidades[pista] = velocidades[pista] || []).push(nota[3] || 0);
  const umbral = Object.fromEntries(Object.entries(velocidades).map(([pista, lista]) => [pista, lista.slice().sort((a, b) => a - b)[Math.floor(lista.length * 0.75)] || 0]));
  const anticipa = { montuno: [0, 0], bajo: [0, 0] };
  let compasesConBajo = 0; let unoLibre = 0;
  filas.forEach((fila, indice) => {
    const otroLado = fila.clave.length === 3 ? SOLO_DEL_LADO_DOS : SOLO_DEL_LADO_TRES;
    const golpes = Object.entries(fila.notas || {}).filter(([pista]) => PISTAS.test(pista))
      .flatMap(([pista, notas]) => notas.filter((nota) => (nota[3] || 0) >= Math.max(1, umbral[pista])).map((nota) => [pista, nota[0]]));
    for (const paso of String((fila.rejillaBateria || {}).kick || '').split('').map((golpe, paso) => (golpe === 'X' ? paso : -1)).filter((paso) => paso >= 0)) golpes.push(['conga(bombo)', paso]);
    for (const [pista, paso] of golpes) {
      lado.golpes[pista] = (lado.golpes[pista] || 0) + 1;
      if (otroLado.includes(paso)) lado.contrarios[pista] = (lado.contrarios[pista] || 0) + 1;
    }
    const bajo = (fila.notas || {}).bass || [];
    if (bajo.length) { compasesConBajo += 1; if (!bajo.some((nota) => nota[0] === 0)) unoLibre += 1; }
    const siguiente = filas[indice + 1];
    if (!siguiente) return;
    for (const [pista, notas] of Object.entries(fila.notas || {})) {
      const quien = MONTUNO.test(pista) ? 'montuno' : pista === 'bass' ? 'bajo' : null;
      const raizAhora = (fila.raices || {})[pista]; const raizLuego = (siguiente.raices || {})[pista];
      if (!quien || !Number.isFinite(raizAhora) || !Number.isFinite(raizLuego) || clase(raizAhora) === clase(raizLuego)) continue;
      const desde = quien === 'montuno' ? 14 : 12;
      anticipa[quien][1] += 1;
      if (notas.some((nota) => nota[0] >= desde && clase(nota[1]) === clase(raizLuego))) anticipa[quien][0] += 1;
    }
  });
  const proporcion = ([hechas, total]) => (total ? hechas / total : null);
  return { compases: filas.length, lado, anticipaMontuno: proporcion(anticipa.montuno), anticipaBajo: proporcion(anticipa.bajo),
    cambios: anticipa, unoLibre: compasesConBajo ? unoLibre / compasesConBajo : null };
}
const pct = (valor) => (valor === null ? '—' : `${Math.round(100 * valor)} %`);

module.exports = {
  nombre: 'clave',
  pregunta: '¿los acentos, el montuno y el tumbao obedecen a la clave (lado, anticipación, el 1 libre)?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (medida.compases < 8) return [];
    const hallazgos = [];
    const porPista = Object.keys(medida.lado.golpes).map((pista) => [pista, (medida.lado.contrarios[pista] || 0) / medida.lado.golpes[pista], medida.lado.golpes[pista]]);
    for (const [pista, contraria, golpes] of porPista) if (golpes >= 8 && contraria > 0.1) hallazgos.push({ clase: 'CLAVE-CONTRARIA', pista, detalle: `${pct(contraria)} de ${golpes} golpes fuertes en el lado equivocado` });
    if (medida.anticipaMontuno !== null && medida.anticipaMontuno < 0.5) hallazgos.push({ clase: 'MONTUNO-SIN-ANTICIPAR', pista: 'keys', detalle: `anticipa ${pct(medida.anticipaMontuno)} de ${medida.cambios.montuno[1]} cambios` });
    if (medida.anticipaBajo !== null && medida.anticipaBajo < 0.5) hallazgos.push({ clase: 'TUMBAO-SIN-ANTICIPAR', pista: 'bass', detalle: `anticipa ${pct(medida.anticipaBajo)} de ${medida.cambios.bajo[1]} cambios` });
    if (medida.unoLibre !== null && medida.unoLibre < 0.5) hallazgos.push({ clase: 'TUMBAO-EN-EL-UNO', pista: 'bass', detalle: `el 1 queda libre en ${pct(medida.unoLibre)} de los compases` });
    const lados = porPista.map(([pista, contraria, golpes]) => `${pista} ${pct(contraria)}/${golpes}`).join(' · ');
    hallazgos.push({ clase: 'CLAVE', pista: 'clave', informativo: true, detalle: `lado equivocado: ${lados} · anticipa montuno ${pct(medida.anticipaMontuno)}, bajo ${pct(medida.anticipaBajo)} · 1 del bajo libre ${pct(medida.unoLibre)}` });
    return hallazgos;
  },
  // Control: una salsa que obedece (bajo en el 6 y el 12 con la raíz siguiente, montuno que adelanta el acorde en
  // el 14, acentos en su lado) frente a la de antes del 11-03 (bajo y montuno en el 1, acentos del tresillo en el
  // lado 2).
  autoprueba() {
    const fila = (indice, sana) => {
      const raiz = indice % 2 ? 53 : 48; const siguiente = indice % 2 ? 48 : 53;
      const clave = indice % 2 ? LADO_DOS : LADO_TRES;
      const acentos = sana ? clave : [0, 6, 12];
      return {
        clave,
        raices: { bass: raiz - 12, keys: raiz },
        notas: {
          bass: sana ? [[6, raiz - 12, 2, 90], [12, siguiente - 12, 4, 96]] : [[0, raiz - 12, 4, 100], [8, raiz - 5, 2, 80], [14, siguiente - 12, 2, 90]],
          keys: [...acentos.map((paso) => [paso, raiz, 2, 110]), [2, raiz + 4, 2, 70], [10, raiz + 7, 2, 70], [14, sana ? siguiente : raiz + 7, 2, 72]],
        },
      };
    };
    const cancion = (sana) => ({ porCompas: Array.from({ length: 16 }, (_, indice) => fila(indice, sana)) });
    const clases = (grabacion) => module.exports.leer(grabacion).filter((h) => !h.informativo).map((h) => h.clase).sort().join('+') || 'obedece';
    const sana = clases(cancion(true));
    const rota = clases(cancion(false));
    const ok = sana === 'obedece' && /CLAVE-CONTRARIA/.test(rota) && /MONTUNO-SIN-ANTICIPAR/.test(rota) && /TUMBAO-EN-EL-UNO/.test(rota);
    return { ok, detalle: `sana → ${sana} · la de antes → ${rota}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} clave: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }

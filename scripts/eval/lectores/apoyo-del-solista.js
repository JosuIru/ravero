/**
 * LECTOR "apoyo-del-solista" — ¿el solista APOYA en notas del acorde en los tiempos fuertes? (2026-10-06)
 * ================================================================================================
 * La revisión de compositores del 10-06 encontró que el electrónico y el orquestal pensaban sus
 * grados en el modo de la canción y los traducían desde la raíz del acorde: sobre el III de La
 * menor, el "reposo" salía Re y el arpegio Do-Re-Sol-La. `afinacion` no lo ve —Re está en la
 * escala— y `roce` tampoco —no hay semitono tenido—: la nota es correcta y el APOYO, no. Una
 * melodía que en la parte no toca el acorde suena a que no sabe dónde está.
 *
 * Cuenta las notas del solista que ATACAN en la parte (cada negra) y, de ellas, cuántas son
 * raíz, 3ª, 5ª o 7ª diatónicas del acorde del compás (la raíz que el CLIP cree tener, apilada en
 * la escala madre del compás). No juzga la nota de paso: solo la parte.
 *
 *   APOYO-FLOJO   < 55 % de las notas en la parte son del acorde (con ≥ 24 notas en la parte).
 *                 UMBRAL PROVISIONAL (2026-10-06): un solista tonal apoya en el acorde la mayoría
 *                 de las veces; la apoyatura existe y es bonita, pero no es la regla. Recalibrar.
 *   APOYO         informativo: el porcentaje, para comparar A/B con --knobs.
 */
'use strict';

const { acordeDeLaEscala } = require('../../lib/acorde-de-la-escala.js');

const NOTAS_MINIMAS = 24;
const APOYO_MINIMO = 0.55;
const PASOS_POR_PARTE = 4;
const PISTAS_SOLISTAS = ['lead', 'melody', 'guitar_lead'];
// ARMONÍA EXTENDIDA (2026-10-13). En deephouse el solista apoyaba un 52 % «en el acorde» y salía APOYO-FLOJO; mirado
// grado a grado, el 20 % de sus notas en la parte eran la 11ª —el acorde menor 11 de Larry Heard o Kerri Chandler, el
// color del género— y otro 5 % la 9ª. En estos géneros la 9ª y la 11ª diatónicas cuentan como apoyo: no es nota de
// paso, es el acorde que suena.
const GENEROS_DE_ARMONIA_EXTENDIDA = /^(deephouse|lofi|jazz|chillout|rnb|bossanova|gypsyswing)$/;

// La 3ª, la 5ª y la 7ª del acorde, apiladas en la escala del compás desde la raíz (diatónicas: en
// La menor, el acorde de Do lleva Mi y Si, no Mi♭ ni Si♭).
// LA MISMA VERDAD QUE LOS ESCRITORES (2026-11-05, acordeDiatonicoDesde): en la menor armónica de la electrónica funcional
// la sensible es del V y del vii°; el resto de acordes se apila en la menor natural (el III es mayor, no aumentado).
// Sin esto, el lector seguía esperando el III aumentado y contaba fuera del acorde la 5ª justa que tocan pad y arpegio.
const GENEROS_DE_ARMONIA_FUNCIONAL_EN_MENOR = /^(trance|edm|goa|psytrance|dark|industrial|hardtechno|mixed)$/;
function clasesParaApilar(clases, raiz, genero) {
  if (!GENEROS_DE_ARMONIA_FUNCIONAL_EN_MENOR.test(String(genero || '')) || !Array.isArray(clases) || clases.length !== 7) return clases;
  const tonica = clases[0];
  const relativas = clases.map((clase) => (((clase - tonica) % 12) + 12) % 12).sort((a, b) => a - b);
  const esMenorArmonica = [0, 2, 3, 5, 7, 8, 11].every((grado, posicion) => relativas[posicion] === grado);
  const relativoDeLaRaiz = (((raiz - tonica) % 12) + 12) % 12;
  if (!esMenorArmonica || relativoDeLaRaiz === 7 || relativoDeLaRaiz === 11) return clases;
  return clases.map((clase) => ((((clase - tonica) % 12) + 12) % 12 === 11 ? (tonica + 10) % 12 : clase));
}

// Fuera de las siete notas, apilar terceras no da el acorde: ver scripts/lib/acorde-de-la-escala.js.
const notasDelAcorde = acordeDeLaEscala;

function pistaSolista(grabacion, fila) {
  const declarada = grabacion.leadDeLaCara && (fila.notas || {})[grabacion.leadDeLaCara] ? grabacion.leadDeLaCara : null;
  return declarada || PISTAS_SOLISTAS.find((pista) => ((fila.notas || {})[pista] || []).length > 0) || null;
}

function medir(grabacion) {
  const porPista = {};
  for (const fila of grabacion.porCompas || []) {
    if (!fila.armonia || !Array.isArray(fila.armonia.clases)) continue;
    const pista = pistaSolista(grabacion, fila);
    if (!pista) continue;
    const raiz = Number.isFinite((fila.raices || {})[pista]) ? ((fila.raices[pista] % 12) + 12) % 12 : fila.armonia.raizAcorde;
    const delAcorde = notasDelAcorde(raiz, clasesParaApilar(fila.armonia.clases, raiz, grabacion.genero), GENEROS_DE_ARMONIA_EXTENDIDA.test(String(grabacion.genero || '')));
    // La segunda mitad del compás puede llevar otro acorde (la dominante de paso del jazz, 2026-10-07): sus
    // notas se juzgan contra ESE acorde (raíz, 3ª mayor, 5ª, 7ª menor), no contra el de la primera mitad.
    const raizSegunda = (fila.raicesSegundaMitad || {})[pista];
    const deLaSegunda = Number.isFinite(raizSegunda) ? new Set([0, 4, 7, 10].map((intervalo) => (raizSegunda + intervalo) % 12)) : null;
    const ficha = porPista[pista] || (porPista[pista] = { enLaParte: 0, apoyan: 0, ejemplo: null });
    for (const [paso, altura] of fila.notas[pista] || []) {
      if (!Number.isFinite(altura) || paso % PASOS_POR_PARTE !== 0) continue;
      ficha.enLaParte += 1;
      const acordeDelPaso = (deLaSegunda && paso >= 8) ? deLaSegunda : delAcorde;
      if (acordeDelPaso.has(((altura % 12) + 12) % 12)) ficha.apoyan += 1;
    }
  }
  return porPista;
}

module.exports = {
  nombre: 'apoyo-del-solista',
  pregunta: '¿el solista apoya en notas del acorde en los tiempos fuertes?',
  medir,
  leer(grabacion) {
    return Object.entries(medir(grabacion))
      .filter(([, ficha]) => ficha.enLaParte >= NOTAS_MINIMAS)
      .map(([pista, ficha]) => {
        const proporcion = ficha.apoyan / ficha.enLaParte;
        return {
          clase: proporcion < APOYO_MINIMO ? 'APOYO-FLOJO' : 'APOYO', pista,
          detalle: `${Math.round(100 * proporcion)} % de las notas en la parte son del acorde (${ficha.apoyan}/${ficha.enLaParte})`,
        };
      });
  },
  // Control: sobre Do mayor con la progresión Do–Fa, un solista que apoya en el acorde y otro que
  // toca siempre Re en la parte (en escala, fuera del acorde). El primero no puede salir flojo.
  autoprueba() {
    const doMayor = [0, 2, 4, 5, 7, 9, 11];
    const grabacion = (alturas) => ({
      leadDeLaCara: 'lead',
      porCompas: Array.from({ length: 16 }, (_, compas) => {
        const raiz = compas % 2 ? 5 : 0;
        return { armonia: { clases: doMayor, raizAcorde: raiz }, raices: { lead: raiz },
          notas: { lead: alturas(raiz).map((altura, indice) => [indice * 4, altura, 4, 90]) } };
      }),
    });
    const clase = (alturas) => (module.exports.leer(grabacion(alturas))[0] || {}).clase;
    const apoya = clase((raiz) => (raiz === 0 ? [60, 64, 67, 64] : [65, 69, 72, 69]));
    const flojo = clase(() => [62, 62, 62, 62]);
    return { ok: apoya === 'APOYO' && flojo === 'APOYO-FLOJO', detalle: `apoya en el acorde → ${apoya} · siempre Re → ${flojo}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} apoyo-del-solista: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}

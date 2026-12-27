/**
 * LECTOR "no-acordes" — ¿las notas del solista fuera del acorde, en la parte, son figuras (resueltas, preparadas) o sueltas? (2026-11-06)
 * ================================================================================================
 * PLAN-PARTITURA-VERTICAL F4.1. La misma medida que scripts/eval/referencia-no-acordes.js aplica a dos corpus de dominio
 * público: en cada negra, la nota del solista que suena; si no es de la tríada del acorde del compás (apilada en la escala
 * del compás con su 7.ª, como `apoyo-del-solista`, y con las blue notes en la familia del blues), si resuelve por grado a una nota del acorde y si venía preparada (ya sonaba).
 * Referencia (11-06): corales de Bach 8 % fuera, 77 % de ellas resueltas y 19 % libres; tonadas folk de Nottingham 32 %
 * fuera, 38 % resueltas y 50 % libres.
 *
 *   NO-ACORDES-SUELTOS   más del 60 % de las notas fuera del acorde no resuelven ni vienen preparadas (con ≥ 12 fuera):
 *                        no son figuras, son notas que caen donde caen (el folk, el más suelto de los dos corpus, da 50 %).
 *   TENIDAS-SIN-RESOLVER más del 25 % de las notas fuera del acorde son notas que ya sonaban y se quedan sobre el acorde
 *                        nuevo sin ir a él (con ≥ 12 fuera). Bach 4 %, folk 12 %. La nota alargada por el fraseo sobre el
 *                        cambio de acorde es la causa medida en country (F6, 11-06).
 *   TODO-EN-EL-ACORDE    menos del 3 % fuera con ≥ 120 notas en la parte: ni una apoyatura (Bach: 8 %).
 *   NO-ACORDES           informativo: los porcentajes, para comparar A/B.
 * Umbrales PROVISIONALES: recalibrar con referencias por idioma (el pop, el soul y el club no son Bach ni una giga).
 *   npm run censo -- --lectores=no-acordes --genres=pop,soul
 * Síntomas: «la melodía es sosa», «no hay apoyaturas», «la nota no va a ningún sitio», no-acordes sin resolver.
 */
'use strict';

const { medirLinea, resumen } = require('../referencia-no-acordes.js');
const { acordeDeLaEscala } = require('../../lib/acorde-de-la-escala.js');

const PISTAS_SOLISTAS = ['lead', 'melody', 'guitar_lead'];
const MINIMO_FUERA = 12;
const MINIMO_EN_LA_PARTE = 120;
const LIBRES_MAXIMO = 0.6;
const FUERA_MINIMO = 0.03;
const TENIDAS_SIN_RESOLVER_MAXIMO = 0.25;
const PASOS_POR_COMPAS = 16;

// EL ACORDE QUE CUENTA (afinado el mismo día, con la primera lectura): la tríada pelada contaba como «fuera» la 7.ª del
// acorde que tocan el pad y el comping (pop: la maj7 tenida en el 3) y las blue notes del idioma (soul: la 3.ª y la 7.ª
// menores sobre el acorde mayor, el 43 % de sus «tendidas»). Aquí, como en `apoyo-del-solista`: la cuatríada apilada en la
// escala del compás; en la familia del blues, además, la 3.ª y la 7.ª menores de la raíz son color, no notas fuera.
// La referencia (Bach, folk) se mide contra lo que suena —el coral, con sus séptimas en las voces de abajo—.
const GENEROS_DE_BLUE_NOTES = /^(blues|soul|funk|rock|hardrock|funkrock|grunge|rnb|gospel|hiphop|reggae|country|jazz|gypsyswing|metal|punk)$/;
function acordeQueCuenta(raiz, clasesDeEscala, genero) {
  const notas = acordeDeLaEscala(raiz, clasesDeEscala);
  if (GENEROS_DE_BLUE_NOTES.test(String(genero || '').toLowerCase())) { notas.add((raiz + 3) % 12); notas.add((raiz + 10) % 12); }
  return notas;
}

function pistaSolista(grabacion, fila) {
  const declarada = grabacion.leadDeLaCara && (fila.notas || {})[grabacion.leadDeLaCara] ? grabacion.leadDeLaCara : null;
  return declarada || PISTAS_SOLISTAS.find((pista) => ((fila.notas || {})[pista] || []).length > 0) || null;
}

function medir(grabacion) {
  const lineas = {};
  const acordes = {};
  (grabacion.porCompas || []).forEach((fila, compas) => {
    if (!fila.armonia || !Array.isArray(fila.armonia.clases)) return;
    const pista = pistaSolista(grabacion, fila);
    if (!pista) return;
    const raiz = Number.isFinite((fila.raices || {})[pista]) ? (((fila.raices[pista] % 12) + 12) % 12) : fila.armonia.raizAcorde;
    if (!Number.isFinite(raiz)) return;
    const raizSegunda = (fila.raicesSegundaMitad || {})[pista];
    (acordes[pista] || (acordes[pista] = new Map())).set(compas, { primera: acordeQueCuenta(raiz, fila.armonia.clases, grabacion.genero), segunda: Number.isFinite(raizSegunda) ? acordeQueCuenta(((raizSegunda % 12) + 12) % 12, fila.armonia.clases, grabacion.genero) : null });
    const linea = lineas[pista] || (lineas[pista] = []);
    for (const [paso, altura, duracion] of fila.notas[pista] || []) {
      if (Number.isFinite(altura)) linea.push({ paso: compas * PASOS_POR_COMPAS + paso, altura, dur: Math.max(1, Number(duracion) || 1) });
    }
  });
  const porPista = {};
  for (const [pista, linea] of Object.entries(lineas)) {
    const acordeEn = (paso) => {
      const delCompas = acordes[pista].get(Math.floor(paso / PASOS_POR_COMPAS));
      if (!delCompas) return null;
      return (delCompas.segunda && paso % PASOS_POR_COMPAS >= PASOS_POR_COMPAS / 2) ? delCompas.segunda : delCompas.primera;
    };
    porPista[pista] = medirLinea(linea, acordeEn);
  }
  return porPista;
}

module.exports = {
  nombre: 'no-acordes',
  pregunta: '¿las notas del solista fuera del acorde son figuras (resueltas o preparadas) o sueltas?',
  medir,
  leer(grabacion) {
    const hallazgos = [];
    for (const [pista, total] of Object.entries(medir(grabacion))) {
      if (total.enLaParte < MINIMO_EN_LA_PARTE && total.fuera < MINIMO_FUERA) continue;
      const cifras = resumen(total);
      const detalle = `${cifras.fuera} % fuera del acorde en la parte (${total.fuera}/${total.enLaParte}) · resuelven ${cifras.resuelven} % · preparadas ${cifras.preparadas} % · libres ${cifras.libres} % · tendidas sin resolver ${cifras.tendidasSinResolver} %`;
      let claseDelHallazgo = 'NO-ACORDES';
      if (total.fuera >= MINIMO_FUERA && total.libres / total.fuera > LIBRES_MAXIMO) claseDelHallazgo = 'NO-ACORDES-SUELTOS';
      else if (total.fuera >= MINIMO_FUERA && total.tendidasSinResolver / total.fuera > TENIDAS_SIN_RESOLVER_MAXIMO) claseDelHallazgo = 'TENIDAS-SIN-RESOLVER';
      else if (total.enLaParte >= MINIMO_EN_LA_PARTE && total.fuera / total.enLaParte < FUERA_MINIMO) claseDelHallazgo = 'TODO-EN-EL-ACORDE';
      hallazgos.push({ clase: claseDelHallazgo, pista, detalle });
    }
    return hallazgos;
  },
  // Control de la propia vara: una línea que pone la 4.ª en el 1 y resuelve a la 3.ª no es suelta; una que pone la 4.ª
  // y salta a la 6.ª, sí; una que está siempre en el acorde es TODO-EN-EL-ACORDE.
  autoprueba() {
    const grabacion = (figura) => ({ porCompas: Array.from({ length: 40 }, () => ({ armonia: { clases: [0, 2, 4, 5, 7, 9, 11], raizAcorde: 0 }, raices: {}, notas: { lead: figura } })) });
    const clase = (figura) => (module.exports.leer(grabacion(figura))[0] || {}).clase;
    const resuelta = clase([[0, 65, 4], [4, 64, 4], [8, 67, 4], [12, 60, 4]]);
    const suelta = clase([[0, 65, 4], [4, 72, 4], [8, 67, 4], [12, 60, 4]]);
    const plana = clase([[0, 60, 4], [4, 64, 4], [8, 67, 4], [12, 64, 4]]);
    const ok = resuelta === 'NO-ACORDES' && suelta === 'NO-ACORDES-SUELTOS' && plana === 'TODO-EN-EL-ACORDE';
    return { ok, detalle: `4.ª que resuelve → ${resuelta} · 4.ª que salta a la 8.ª → ${suelta} · siempre en el acorde → ${plana}` };
  },
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} no-acordes: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}

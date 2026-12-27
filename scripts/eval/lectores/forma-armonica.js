/**
 * LECTOR "forma-armonica" — ¿cada coro recorre su forma entera, o la armonía se queda a medias? (2026-11-03)
 * ================================================================================================
 * PLAN-DIEZ F4.1: «formas armónicas completas como objeto… validar con % de secciones que llegan ≥80 %». Una sección
 * de cuerpo o de solo LLEGA si sus acordes, compás a compás desde su entrada, siguen la forma de su idioma en ≥80 %:
 *   · coro de BLUES de 12 (también el blues de jazz): esqueleto por compás con sus variantes (quick change en el 2,
 *     V o IV en el 10, turnaround en el 12, el ii-V del blues de jazz en el 9-10);
 *   · cabeza AABA de 32 (jazz): las tres A coinciden entre sí y el puente B es otra cosa.
 * Solo en blues y jazz. Y en cualquier género, el PRE-ESTRIBILLO: prepara si su último compás es una dominante (V o
 * bVII) o la subdominante que empuja (IV); cierra si cae en el I, que es lo contrario de preparar.
 *   PRE-QUE-CIERRA  algún pre-estribillo acaba en la tónica: el estribillo entra sin que nada lo pida.
 * Acorde = la raíz que cree el bajo (`raices.bass`) o, sin él, la de la banda; grado sobre la tónica de la escala.
 *
 *   FORMA-A-MEDIAS  menos del 80 % de las secciones juzgables llegan.
 *   FORMA           informativo: % que llega y la sección que peor sigue su forma.
 * No juzga el VAMP (una raíz en toda la canción: el jazz modal, el drone): eso es idioma, no una forma rota.
 * Uso: npm run censo -- --lectores=forma-armonica --genres=jazz,blues --canciones=2
 */
'use strict';

const UMBRAL = 0.8;
const clase = (valor) => ((Math.round(valor) % 12) + 12) % 12;
// Grados permitidos por compás del coro de 12 (semitonos sobre la tónica). 3 = el bIII del menor no entra: el blues
// menor cambia la cualidad, no el grado.
const BLUES_12 = [[0], [0, 5], [0], [0], [5], [5, 6], [0, 4], [0, 9], [7, 2, 8], [5, 7], [0, 4], [7, 0, 9, 2]];
const ES_LARGA = /verse|chorus|solo|head|tema|groove/i;
// Solo los idiomas que VIVEN de una forma armónica fija: al pop o al rock no se les pide un coro de 12.
const GENEROS_CON_FORMA = /^(blues|jazz)$/;

function gradosDe(filas) {
  return filas.map((fila) => {
    const raiz = Number.isFinite((fila.raices || {}).bass) ? fila.raices.bass : (fila.armonia || {}).raizAcorde;
    const tonica = ((fila.armonia || {}).clases || [])[0];
    return Number.isFinite(raiz) && Number.isFinite(tonica) ? clase(raiz - tonica) : null;
  });
}
function notaDeBlues(grados) {
  if (grados.length < 12) return 0;
  return grados.reduce((suma, grado, compas) => suma + (BLUES_12[compas % 12].includes(grado) ? 1 : 0), 0) / grados.length;
}
function notaDeAaba(grados) {
  if (grados.length < 32) return 0;
  let notaTotal = 0;
  for (let coro = 0; coro + 32 <= grados.length; coro += 32) {
    const [a1, a2, puente, a3] = [0, 8, 16, 24].map((inicio) => grados.slice(coro + inicio, coro + inicio + 8));
    const iguales = (uno, otro, hasta) => uno.slice(0, hasta).filter((grado, compas) => grado === otro[compas]).length;
    // Las A comparten sus seis primeros compases; los dos últimos son la primera y la segunda casilla (gira / cierra).
    const repetida = (iguales(a1, a2, 6) + iguales(a1, a3, 6) + 4) / 16;
    const puenteDistinto = 8 - iguales(a1, puente, 8) >= 3 && new Set(a1).size > 1;
    notaTotal += puenteDistinto ? repetida : 0;
  }
  return notaTotal / Math.floor(grados.length / 32);
}

function medir(grabacion) {
  const filas = grabacion.porCompas || [];
  const grados = gradosDe(filas);
  // Vamp = una raíz en el 90 % de los compases (el acorde-momento del clímax no lo convierte en forma).
  const conGrado = grados.filter((grado) => grado !== null);
  const masComun = Math.max(0, ...[...new Set(conGrado)].map((grado) => conGrado.filter((otro) => otro === grado).length));
  const vamp = !conGrado.length || masComun >= 0.9 * conGrado.length;
  const secciones = [];
  filas.forEach((fila, compas) => {
    const nombre = String(fila.seccion || fila.fase || '');
    if (!secciones.length || secciones[secciones.length - 1].nombre !== nombre) secciones.push({ nombre, desde: compas, grados: [] });
    secciones[secciones.length - 1].grados.push(grados[compas]);
  });
  // La última sección la corta la ventana de la grabación, no la forma: no se juzga (salvo si es la única).
  const completas = secciones.length > 1 ? secciones.slice(0, -1) : secciones;
  const juzgadas = completas.filter((seccion) => ES_LARGA.test(seccion.nombre) && seccion.grados.length >= 12)
    .map((seccion) => ({ ...seccion, nota: Math.max(notaDeBlues(seccion.grados), notaDeAaba(seccion.grados)) }));
  // Pre-estribillos: el compás que lo cierra (el último de la sección). Uno recortado a menos de 4 no se juzga.
  const pres = secciones.filter((seccion) => /pre/i.test(seccion.nombre) && seccion.grados.length >= 4)
    .map((seccion) => ({ ...seccion, final: seccion.grados[seccion.grados.length - 1] }));
  const preparan = pres.filter((seccion) => [7, 10, 5].includes(seccion.final)).length;
  const cierran = pres.filter((seccion) => seccion.final === 0).length;
  const llegan = juzgadas.filter((seccion) => seccion.nota >= UMBRAL).length;
  const peor = juzgadas.slice().sort((a, b) => a.nota - b.nota)[0] || null;
  return { vamp, juzgadas: juzgadas.length, llegan, proporcion: juzgadas.length ? llegan / juzgadas.length : 1, peor, pres: pres.length, preparan, cierran };
}

module.exports = {
  nombre: 'forma-armonica',
  pregunta: '¿cada coro de blues o cabeza de jazz recorre su forma armónica entera?',
  medir,
  leer(grabacion) {
    const medida = medir(grabacion);
    const delPre = [];
    if (medida.pres) {
      const detalle = `pre-estribillos que preparan ${medida.preparan}/${medida.pres} · que cierran en I ${medida.cierran}`;
      delPre.push({ clase: 'PRE-ESTRIBILLO', pista: 'armonia', informativo: true, detalle });
      if (medida.cierran) delPre.unshift({ clase: 'PRE-QUE-CIERRA', pista: 'armonia', detalle });
    }
    if (!GENEROS_CON_FORMA.test(String(grabacion.genero || '')) || medida.vamp || !medida.juzgadas) return delPre;
    const resumen = `llegan ${medida.llegan}/${medida.juzgadas} secciones (${Math.round(100 * medida.proporcion)} %)`
      + (medida.peor ? ` · peor: ${medida.peor.nombre} en el ${medida.peor.desde} (${medida.peor.grados.length} c., ${Math.round(100 * medida.peor.nota)} %)` : '');
    const hallazgos = [{ clase: 'FORMA', pista: 'armonia', informativo: true, detalle: resumen }];
    if (medida.proporcion < UMBRAL) hallazgos.unshift({ clase: 'FORMA-A-MEDIAS', pista: 'armonia', detalle: resumen });
    return hallazgos.concat(delPre);
  },
  // Control: un blues con dos coros de 12 y una cabeza AABA llegan; el coro estirado a dos compases por acorde
  // (I×8 IV×3 I, el defecto medido el 11-03) y el bucle de cuatro acordes sin puente no.
  autoprueba() {
    const fila = (grado, seccion) => ({ seccion, raices: { bass: 48 + grado }, armonia: { clases: [0, 2, 4, 5, 7, 9, 11] } });
    const cancion = (grados, seccion) => ({ genero: 'jazz', porCompas: grados.map((grado) => fila(grado, seccion)) });
    const coro = [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7];
    const estirado = [0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 0];
    const a = [0, 9, 2, 7, 0, 9, 2, 7]; const b = [5, 5, 10, 10, 4, 4, 2, 7];
    const bucle = Array.from({ length: 32 }, (_, compas) => [0, 9, 2, 7][compas % 4]);
    const clases = (grabacion) => module.exports.leer(grabacion).filter((h) => !h.informativo).map((h) => h.clase).join('+') || 'llega';
    const blues = clases(cancion([...coro, ...coro], 'verse'));
    const roto = clases(cancion([...estirado, ...estirado], 'verse'));
    const aaba = clases(cancion([...a, ...a, ...b, ...a], 'verse'));
    const sinForma = clases(cancion(bucle, 'verse'));
    // Pop: verso, pre-estribillo de 4 que acaba en V (prepara) o en I (el defecto del 11-03: cierra antes de tiempo).
    const pop = (finalDelPre) => ({ genero: 'pop', porCompas: [...[0, 7, 9, 5].map((grado) => fila(grado, 'verse')), ...[5, 9, 2, finalDelPre].map((grado) => fila(grado, 'prechorus')), ...[0, 7, 9, 5].map((grado) => fila(grado, 'chorus'))] });
    const prepara = clases(pop(7));
    const cierra = clases(pop(0));
    const ok = blues === 'llega' && aaba === 'llega' && roto === 'FORMA-A-MEDIAS' && sinForma === 'FORMA-A-MEDIAS' && prepara === 'llega' && cierra === 'PRE-QUE-CIERRA';
    return { ok, detalle: `blues 12 → ${blues} · estirado → ${roto} · AABA → ${aaba} · bucle de 4 → ${sinForma} · pre en V → ${prepara} · pre en I → ${cierra}` };
  },
};
if (require.main === module) { const r = module.exports.autoprueba(); console.log(`${r.ok ? '✓' : '✗'} forma-armonica: ${r.detalle}`); process.exit(r.ok ? 0 : 1); }

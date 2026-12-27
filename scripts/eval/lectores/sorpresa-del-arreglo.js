/**
 * LECTOR "sorpresa-del-arreglo" — ¿el arreglo cambia, y cuándo lo hace, se veía venir? (2026-12-09)
 * ================================================================================================
 * Usuario 12-09: «¿hay jueces que midan lo sorprendente que es la música?». Los que había miran la MELODÍA (sorpresa en
 * bits de melodia:real, entropía de intervalos de eval:artistica, frase-predecible) o el molde entre canciones (formulas).
 * Nadie medía la sorpresa del ARREGLO: voces que entran y salen, el bombo que se va, la batería que cambia de figura —
 * la sorpresa que más se oye en el club, donde la melodía es poca y el contraste ES quitar y devolver.
 *
 * Por compás se toma la TEXTURA: qué voces melódicas suenan (nota que ataca o que viene ligada, fader audible, con turno)
 * y qué piezas de batería tocan y con qué figura. Un SUCESO es un compás cuya textura se aparta de la del anterior en ≥ 2
 * puntos (voz o pieza que entra o sale = 1; pieza que cambia de figura = ½): una sola voz que respira no es un suceso.
 * Cada suceso se clasifica:
 *   · DE FRASE       cae en el primer compás de una frase de 8 (reloj del plan): el oído lo espera ahí.
 *   · A DESTIEMPO    cae en cualquier otro compás: un corte, un relleno, una entrada adelantada.
 *   · NUEVO          trae una textura que la canción no había sonado nunca (vs. volver a una ya oída).
 *
 *   ARREGLO-PLANO     menos de 1 suceso cada 16 compases, o un tramo de ≥ 32 compases sin ninguno (con ≥ 32 grabados).
 *   ARREGLO-SORPRESA  informativo: sucesos/16 compases, % a destiempo, % nuevos y el tramo más largo sin cambio.
 * No hay franja «buena» de destiempo todavía: sin calibrar contra música real, el número describe, no juzga.
 * Primera medida (12-09, 6 géneros × 2): techno 1,2-1,3 sucesos/16 y tramos de 32-40 compases → PLANO; house y trance
 * 2,1-2,7, con los cambios en el 1.º compás de la frase o en el 8.º (la entrada que se adelanta); rock 5,7-5,9 y pop
 * 3,7-4,6, mucho más a destiempo (balada: casi todos en el 4.º-5.º, frases de cuatro). OJO: no ve el filtro, el proceso
 * ni la automatización, que es donde el techno cambia: su PLANO puede ser idioma, no defecto. Pendiente de oír.
 *   npm run censo -- --lectores=sorpresa-del-arreglo --genres=techno,house,rock --canciones=3
 * Síntomas: «sorprendente», «previsible», «siempre igual», «arreglo plano», «no pasa nada», «se ve venir».
 */
'use strict';

const { suenaEnElCompas } = require('../../lib/nota-sonando');

const COMPASES_DE_FRASE = 8;
const UMBRAL_DE_SUCESO = 2;
const SUCESOS_MINIMOS_POR_16 = 1;
const TRAMO_PLANO = 32;

function texturaDelCompas(filas, compas) {
  const fila = filas[compas] || {};
  const voces = Object.entries(fila.pistas || {})
    .filter(([pista, datos]) => suenaEnElCompas(filas, compas, pista) && datos.volumen > 0.01 && !datos.muted && datos.permiso !== false)
    .map(([pista]) => pista);
  const figuras = fila.rejillaBateria || {};
  const piezas = Object.keys(fila.bateria || {});
  return { voces: new Set(voces), piezas: new Set(piezas), figuras, quien: [...voces].sort().join('+') + '|' + [...piezas].sort().join(',') };
}

function distancia(antes, ahora) {
  let puntos = 0;
  for (const conjunto of ['voces', 'piezas']) {
    for (const nombre of ahora[conjunto]) if (!antes[conjunto].has(nombre)) puntos += 1;
    for (const nombre of antes[conjunto]) if (!ahora[conjunto].has(nombre)) puntos += 1;
  }
  for (const pieza of ahora.piezas) if (antes.piezas.has(pieza) && antes.figuras[pieza] !== ahora.figuras[pieza]) puntos += 0.5;
  return puntos;
}

// El primer compás de cada frase sale del reloj del plan (compás absoluto − inicio de la canción); sin él, del índice.
function posicionEnLaFrase(fila, indice) {
  const inicio = Array.isArray(fila.relojDelPlan) ? Number(fila.relojDelPlan[0]) : NaN;
  const absoluto = Number(fila.compasAbsoluto);
  const compasDeLaCancion = Number.isFinite(inicio) && Number.isFinite(absoluto) && fila.compasAbsoluto !== null ? absoluto - inicio : indice;
  return ((compasDeLaCancion % COMPASES_DE_FRASE) + COMPASES_DE_FRASE) % COMPASES_DE_FRASE;
}

function medir(grabacion) {
  const filas = grabacion.porCompas || [];
  const texturas = filas.map((unused, compas) => texturaDelCompas(filas, compas));
  const vistas = new Set();
  const total = { compases: filas.length, sucesos: 0, duraderos: 0, duraderosDeFrase: 0, efimeros: 0, nuevos: 0, tramoMasLargo: 0, posiciones: Array(COMPASES_DE_FRASE).fill(0) };
  let ultimoSuceso = 0;
  let vueltaDelRelleno = -1;   // el compás que vuelve tras un relleno no es otro suceso: es el final del mismo
  texturas.forEach((textura, compas) => {
    const esSuceso = compas > 0 && compas !== vueltaDelRelleno && distancia(texturas[compas - 1], textura) >= UMBRAL_DE_SUCESO;
    if (esSuceso) {
      total.sucesos += 1;
      // EFÍMERO = relleno o corte: al compás siguiente la textura vuelve a la de antes. Es otra sorpresa que el cambio que
      // se queda, y va en otro sitio (el relleno cierra la frase; el cambio duradero la abre).
      const siguiente = texturas[compas + 1];
      if (siguiente && distancia(texturas[compas - 1], siguiente) < UMBRAL_DE_SUCESO) {
        total.efimeros += 1;
        vueltaDelRelleno = compas + 1;
      } else {
        total.duraderos += 1;
        const posicion = posicionEnLaFrase(filas[compas], compas);
        total.posiciones[posicion] += 1;
        if (posicion === 0) total.duraderosDeFrase += 1;
        // NUEVO se mide por quién suena (voces y piezas), no por la figura: con la figura, cada redoble era «nuevo».
        if (!vistas.has(textura.quien)) total.nuevos += 1;
      }
      total.tramoMasLargo = Math.max(total.tramoMasLargo, compas - ultimoSuceso);
      ultimoSuceso = compas;
    }
    vistas.add(textura.quien);
  });
  total.tramoMasLargo = Math.max(total.tramoMasLargo, texturas.length - ultimoSuceso);
  return total;
}

module.exports = {
  nombre: 'sorpresa-del-arreglo',
  pregunta: '¿el arreglo cambia (voces y batería que entran, salen o cambian de figura) y lo hace donde se espera o a destiempo?',
  medir,
  leer(grabacion) {
    const total = medir(grabacion);
    if (total.compases < TRAMO_PLANO) return [];
    const porDieciseis = (16 * total.sucesos) / total.compases;
    const pct = (parte, de) => (de ? Math.round((100 * parte) / de) : 0);
    const plano = porDieciseis < SUCESOS_MINIMOS_POR_16 || total.tramoMasLargo >= TRAMO_PLANO;
    return [{
      clase: plano ? 'ARREGLO-PLANO' : 'ARREGLO-SORPRESA',
      pista: '(arreglo)',
      detalle: `${total.sucesos} sucesos en ${total.compases} compases (${porDieciseis.toFixed(1)}/16) · rellenos/cortes ${total.efimeros} · `
        + `cambios que se quedan ${total.duraderos}: a destiempo ${pct(total.duraderos - total.duraderosDeFrase, total.duraderos)} %, `
        + `nuevos ${pct(total.nuevos, total.duraderos)} % · por posición en la frase [${total.posiciones.join(' ')}] · tramo más largo sin cambio ${total.tramoMasLargo}`,
      ...(plano ? {} : { informativo: true }),
    }];
  },
};

// Control de la propia vara: una canción que nunca cambia es PLANA; una que quita el bombo y mete el pad cada 8 y hace un
// corte de batería a destiempo (compás 21), no, y ese corte se cuenta a destiempo.
const { grabacionSintetica } = require('./resumen-por-pista');
module.exports.autoprueba = function autoprueba() {
  const conBateria = (grabacion, pasaPorCompas) => {
    grabacion.porCompas.forEach((fila, compas) => {
      const toca = pasaPorCompas(compas);
      fila.bateria = toca === 'corte' ? {} : (toca ? { kick: 4, hihat: 8 } : { hihat: 8 });
      fila.rejillaBateria = toca === 'corte' ? {} : (toca ? { kick: 'X...X...X...X...', hihat: 'X.X.X.X.X.X.X.X.' } : { hihat: 'X.X.X.X.X.X.X.X.' });
    });
    return grabacion;
  };
  const quieta = conBateria(grabacionSintetica({ compases: 64, pistasDelCompas: () => ({ bass: {}, lead: {} }) }), () => true);
  const viva = conBateria(grabacionSintetica({
    compases: 64,
    pistasDelCompas: (compas) => ({ bass: {}, lead: {}, ...(Math.floor(compas / 8) % 2 ? { pad: {} } : {}) }),
  }), (compas) => (compas === 21 ? 'corte' : !(Math.floor(compas / 8) % 2)));
  const clase = (grabacion) => (module.exports.leer(grabacion)[0] || {}).clase;
  const medidaViva = medir(viva);
  const ok = clase(quieta) === 'ARREGLO-PLANO' && clase(viva) === 'ARREGLO-SORPRESA' && medidaViva.efimeros === 1
    && medidaViva.duraderos === medidaViva.duraderosDeFrase && medidaViva.nuevos === 1;
  return { ok, detalle: `quieta → ${clase(quieta)} · viva → ${clase(viva)} (${medidaViva.duraderos} cambios de frase, ${medidaViva.efimeros} corte, ${medidaViva.nuevos} nuevo)` };
};

if (require.main === module) {
  const resultado = module.exports.autoprueba();
  console.log(`${resultado.ok ? '✓' : '✗'} sorpresa-del-arreglo: ${resultado.detalle}`);
  process.exit(resultado.ok ? 0 : 1);
}

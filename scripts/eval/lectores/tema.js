/**
 * LECTOR "tema" — ¿el motivo VUELVE entre secciones? (2026-09-22)
 * ================================================================================================
 * Sucesor de la dimensión MOTIVO de eval:dramaturgia (dramaturgy-audit.js, scoreMotif) y de las
 * sondas sonda-tema-de-cancion / tema-clips-lead, con su mismo criterio: un motivo "vuelve" si una
 * celda de tres saltos (el CONTORNO, no las alturas: sobrevive a la transposición) reaparece en
 * OTRA aparición de sección con material distinto en medio. Repetirse pegado dentro de la misma
 * sección es bucle, no tema — eso lo mide `desarrollo`.
 *
 * Mide la voz PRINCIPAL (el solista; si no hay, la melódica con más notas que no acompaña) y, aparte, cuánto del
 * material del primer estribillo reaparece en los siguientes: el gancho que el oído espera.
 *   SIN-MOTIVO  menos del 3 % de las celdas vuelven (umbral de scoreMotif)
 */
'use strict';

const RETORNO_MINIMO = 0.03;
const ES_ACOMPANAMIENTO = /bass|bajo|sub|reese|pad|drone|texture|perc|drum|chords|rhythm|comp|stab|arp/i;
// El tema lo lleva el solista, no quien más notas toca: la primera medición eligió la guitarra
// rítmica de rock y los acordes de house (más notas que el lead) y medía el retorno del RASGUEO.
const ES_SOLISTA = /lead|melod|solo|vocal|fiddle|flute|whistle|sax|trumpet|violin|oud|ney/i;
const ES_ESTRIBILLO = /chorus|hook|drop|estribillo/i;
const TIMBRE_DE_CAMA = /^(cama|pad|darkpad|wt-pad-[a-z]+|industrial-drone)$/;

// Celdas de tres saltos de una lista de alturas ya ordenada en el tiempo. Nota repetida (0,0,0) no es motivo.
function celdasDeContorno(alturas) {
  const saltos = alturas.slice(1).map((altura, indice) => altura - alturas[indice]);
  const celdas = [];
  for (let indice = 0; indice + 3 <= saltos.length; indice += 1) {
    const celda = saltos.slice(indice, indice + 3).join(',');
    if (celda !== '0,0,0') celdas.push(celda);
  }
  return celdas;
}

// EL SOLISTA LO DICE LA CARA (2026-09-22). Adivinarlo por el nombre de la pista falló en ska: el
// lead va en `keys` (trompeta, saxo u órgano según la cara) y el lector acabó midiendo el órgano del
// bubble, que suena los 96 compases, y lo dio por "solista idéntico en las tres caras". Si la cara
// declara su lead, el solista es la pista que suena con ese instrumento; con empate, la que más
// respira (el solista descansa, el acompañamiento no).
function solistaDeLaCara(grabacion) {
  const lead = String(grabacion.leadDeLaCara || '').toLowerCase();
  if (!lead) return null;
  const compasesPorPista = {};
  for (const fila of grabacion.porCompas) {
    for (const [pista, datos] of Object.entries(fila.pistas || {})) {
      if (!datos.notas) continue;
      const timbre = String((datos.resuelto && datos.resuelto.destino) || datos.instrumento || '').toLowerCase();
      if (timbre === lead || timbre.startsWith(`${lead}-`)) compasesPorPista[pista] = (compasesPorPista[pista] || 0) + 1;
    }
  }
  const maximo = Math.max(0, ...Object.values(compasesPorPista));
  return Object.entries(compasesPorPista).filter(([, compases]) => compases >= maximo / 4)   // un cameo no es el solista
    .sort((a, b) => a[1] - b[1])[0]?.[0] || null;
}

function vozPrincipal(grabacion) {
  const declarada = solistaDeLaCara(grabacion);
  if (declarada) return declarada;
  // LA CAMA NO CANTA (2026-10-03): en industrial la pista `instrument` suena con `cama` —un colchón, no una voz—
  // y, sin otra pista melódica, el lector la daba por solista: `npm run variedad` acusaba MISMO-SOLISTA "cama"
  // en las cinco canciones. Una pista cuyo timbre es de colchón cuenta como acompañamiento, se llame como se llame.
  const camas = new Set();
  for (const fila of grabacion.porCompas) {
    for (const [pista, datos] of Object.entries(fila.pistas || {})) {
      const timbre = String((datos && datos.resuelto && datos.resuelto.destino) || (datos && datos.instrumento) || '');
      if (datos && datos.notas && TIMBRE_DE_CAMA.test(timbre)) camas.add(pista);
    }
  }
  const notasPorPista = {};
  for (const fila of grabacion.porCompas) {
    for (const [pista, notas] of Object.entries(fila.notas || {})) {
      if (!ES_ACOMPANAMIENTO.test(pista) && !camas.has(pista)) notasPorPista[pista] = (notasPorPista[pista] || 0) + notas.length;
    }
  }
  const ordenadas = Object.entries(notasPorPista).sort((a, b) => b[1] - a[1]);
  return (ordenadas.find(([pista]) => ES_SOLISTA.test(pista)) || ordenadas[0])?.[0] || null;
}

function medir(grabacion) {
  const voz = vozPrincipal(grabacion);
  if (!voz) return null;
  const apariciones = [];   // { etiqueta, alturas[] }
  for (const fila of grabacion.porCompas) {
    const etiqueta = fila.seccion || fila.fase;
    let actual = apariciones[apariciones.length - 1];
    if (!actual || actual.etiqueta !== etiqueta) apariciones.push(actual = { etiqueta, alturas: [] });
    const notas = ((fila.notas || {})[voz] || []).slice().sort((a, b) => a[0] - b[0]);
    for (const nota of notas) actual.alturas.push(nota[1]);
  }
  const conMaterial = apariciones.map((aparicion) => ({ ...aparicion, celdas: new Set(celdasDeContorno(aparicion.alturas)) }))
    .filter((aparicion) => aparicion.celdas.size);
  const dondeAparece = new Map();
  conMaterial.forEach((aparicion, indice) => {
    for (const celda of aparicion.celdas) (dondeAparece.get(celda) || dondeAparece.set(celda, new Set()).get(celda)).add(indice);
  });
  const vuelven = [...dondeAparece.values()].filter((indices) => indices.size >= 2).length;
  const estribillos = conMaterial.filter((aparicion) => ES_ESTRIBILLO.test(aparicion.etiqueta));
  let ganchoQueVuelve = null;
  if (estribillos.length >= 2) {
    const primero = estribillos[0].celdas;
    const siguientes = new Set(estribillos.slice(1).flatMap((aparicion) => [...aparicion.celdas]));
    ganchoQueVuelve = [...primero].filter((celda) => siguientes.has(celda)).length / primero.size;
  }
  return {
    voz, apariciones: conMaterial.length, celdas: dondeAparece.size,
    retorno: dondeAparece.size ? vuelven / dondeAparece.size : 0,
    estribillos: estribillos.length, ganchoQueVuelve,
  };
}

module.exports = {
  nombre: 'tema',
  pregunta: '¿el motivo vuelve entre secciones, y el gancho del estribillo en los estribillos?',
  medir,
  vozPrincipal,
  celdasDeContorno,
  leer(grabacion) {
    const medida = medir(grabacion);
    if (!medida || medida.apariciones < 3) return [];
    if (medida.retorno >= RETORNO_MINIMO) return [];
    const gancho = medida.ganchoQueVuelve === null ? 'sin estribillos repetidos'
      : `el primer estribillo reaparece al ${Math.round(medida.ganchoQueVuelve * 100)} %`;
    return [{
      clase: 'SIN-MOTIVO', pista: medida.voz,
      detalle: `vuelve el ${(medida.retorno * 100).toFixed(1)} % de ${medida.celdas} celdas en ${medida.apariciones} apariciones; ${gancho}`,
    }];
  },
  autoprueba() {
    const { grabacionSintetica } = require('./resumen-por-pista');
    const seccionDelCompas = (compas) => ['verse', 'chorus', 'verse', 'chorus'][Math.floor(compas / 12)];
    const conTema = grabacionSintetica({ seccionDelCompas, pistasDelCompas: () => ({ lead: {} }) });
    const sinTema = grabacionSintetica({ seccionDelCompas, pistasDelCompas: () => ({ lead: {} }) });
    const motivo = [60, 62, 64, 67, 65, 64];
    conTema.porCompas.forEach((fila, compas) => {
      fila.notas = { lead: motivo.map((altura, indice) => [indice * 2, altura + (compas % 3) * 2, 2, 90]) };
    });
    // Azar de verdad (generador con semilla): una fórmula modular se repite sola y siembra un tema sin querer.
    let semilla = 12345;
    const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
    sinTema.porCompas.forEach((fila) => {
      fila.notas = { lead: Array.from({ length: 6 }, (unused, indice) => [indice * 2, 48 + Math.floor(azar() * 30), 2, 90]) };
    });
    const conTemaHallazgos = module.exports.leer(conTema);
    const sinTemaHallazgos = module.exports.leer(sinTema);
    const ok = !conTemaHallazgos.length && sinTemaHallazgos.some((hallazgo) => hallazgo.clase === 'SIN-MOTIVO');
    return { ok, detalle: `motivo transportado → ${conTemaHallazgos.map((h) => h.clase).join('+') || 'limpia'} · notas al azar → ${sinTemaHallazgos.map((h) => h.clase).join('+') || 'limpia'}` };
  },
};

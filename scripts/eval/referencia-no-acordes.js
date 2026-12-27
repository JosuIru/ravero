#!/usr/bin/env node
/**
 * REFERENCIA DE NO-ACORDES — ¿cuántas notas fuera del acorde caen en la parte en la música de verdad, y cómo? (2026-11-06)
 * ================================================================================================
 * PLAN-PARTITURA-VERTICAL F4.1: el tema se escribe contra la progresión, con las notas que no son del acorde como figuras
 * con nombre (apoyatura, retardo, nota de paso) preparadas y resueltas, y con una cuota por idioma. La franja de esa cuota
 * sale de aquí, de dos corpus de dominio público:
 *   - Nottingham Music Database (data-raw/nottingham, ~1.000 tonadas folk con su acorde anotado; 4/4);
 *   - corales de Bach (data-raw/jsb, a cuatro voces por semicorchea: la soprano contra las otras tres).
 *
 * Medida (la misma que el lector `no-acordes` aplica a nuestro solista): en cada negra, la nota de la melodía que suena.
 *   fuera     no es de la tríada del acorde que suena ahí;
 *   resuelve  la siguiente nota distinta está a un grado (1-2 semitonos) y es del acorde que suena entonces;
 *   preparada ya sonaba antes de la negra (retardo: la misma nota ligada o repetida);
 *   tendida sin resolver  preparada y que no resuelve: la nota que se queda sobre el acorde nuevo sin ir a él.
 * Cuenta por clase de altura (Nottingham pierde la octava al parsear; para el grado basta).
 *
 * Uso:  node scripts/eval/referencia-no-acordes.js            → tabla de los dos corpus
 *       node scripts/eval/referencia-no-acordes.js --json     → la misma tabla en JSON (la cita el lector)
 * Síntomas: «la melodía es sosa, todo en el acorde», «no hay apoyaturas», «suena a ejercicio», cuota de no-acordes.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const PASOS_POR_NEGRA = 4;
const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
const aUnGrado = (desde, hasta) => { const salto = Math.abs(clase(desde) - clase(hasta)); return Math.min(salto, 12 - salto) >= 1 && Math.min(salto, 12 - salto) <= 2; };

// ¿Caben estas clases en un acorde por terceras (raíz, 3.ª mayor o menor, 5.ª justa o disminuida, 7.ª menor o mayor)?
function esAcordeDeTerceras(clases) {
  for (let raiz = 0; raiz < 12; raiz += 1) {
    if (!clases.has(raiz)) continue;
    for (const tercera of [3, 4]) for (const quinta of [6, 7]) {
      const permitidas = new Set([0, tercera, quinta, 10, 11].map((intervalo) => (raiz + intervalo) % 12));
      if ([...clases].every((otra) => permitidas.has(otra)) && clases.has((raiz + tercera) % 12)) return true;
    }
  }
  return false;
}

/** La medida común. `linea`: [{ paso, altura, dur }] ordenadas (pasos absolutos); `acordeEn(paso)`: Set de clases o null. */
function medirLinea(linea, acordeEn, total = { enLaParte: 0, fuera: 0, resuelven: 0, preparadas: 0, libres: 0, tendidasSinResolver: 0 }) {
  const notas = linea.filter((nota) => Number.isFinite(nota.altura)).sort((a, b) => a.paso - b.paso);
  if (!notas.length) return total;
  const ultimoPaso = notas[notas.length - 1].paso + notas[notas.length - 1].dur;
  let indice = 0;
  for (let paso = Math.ceil(notas[0].paso / PASOS_POR_NEGRA) * PASOS_POR_NEGRA; paso < ultimoPaso; paso += PASOS_POR_NEGRA) {
    while (indice + 1 < notas.length && notas[indice + 1].paso <= paso) indice += 1;
    const nota = notas[indice];
    if (!nota || nota.paso > paso || nota.paso + nota.dur <= paso) continue;   // silencio en la parte
    const acorde = acordeEn(paso);
    if (!acorde || !acorde.size) continue;
    total.enLaParte += 1;
    if (acorde.has(clase(nota.altura))) continue;
    total.fuera += 1;
    const siguiente = notas.slice(indice + 1).find((otra) => clase(otra.altura) !== clase(nota.altura));
    const acordeSiguiente = siguiente ? acordeEn(siguiente.paso) : null;
    const resuelve = Boolean(siguiente && acordeSiguiente && aUnGrado(nota.altura, siguiente.altura) && acordeSiguiente.has(clase(siguiente.altura)));
    const anterior = notas[indice - 1];
    const preparada = nota.paso < paso || Boolean(anterior && clase(anterior.altura) === clase(nota.altura) && anterior.paso + anterior.dur >= nota.paso);
    if (resuelve) total.resuelven += 1;
    if (preparada) total.preparadas += 1;
    if (!resuelve && !preparada) total.libres += 1;
    if (preparada && !resuelve) total.tendidasSinResolver += 1;   // la que ya sonaba y se queda sobre el acorde nuevo sin ir a él
  }
  return total;
}

function resumen(total) {
  const porcentaje = (parte, de) => (de ? Math.round((1000 * parte) / de) / 10 : 0);
  return { enLaParte: total.enLaParte, fuera: porcentaje(total.fuera, total.enLaParte), resuelven: porcentaje(total.resuelven, total.fuera), preparadas: porcentaje(total.preparadas, total.fuera), libres: porcentaje(total.libres, total.fuera), tendidasSinResolver: porcentaje(total.tendidasSinResolver || 0, total.fuera) };
}

function nottingham() {
  const { parseTune, splitTunes, SEMI_TO_DEGREE, SEMI_TO_ROMAN } = require(path.join(RAIZ, 'scripts/ingest/nottingham-abc.js'));
  const directorio = path.join(RAIZ, 'data-raw/nottingham');
  const total = { enLaParte: 0, fuera: 0, resuelven: 0, preparadas: 0, libres: 0, tendidasSinResolver: 0 };
  let tonadas = 0;
  for (const archivo of fs.readdirSync(directorio).filter((nombre) => nombre.endsWith('.abc'))) {
    for (const tonada of splitTunes(fs.readFileSync(path.join(directorio, archivo), 'utf8'))) {
      const cuerpo = tonada.bodyLines.join('\n');
      const eventos = parseTune(tonada.headers, cuerpo);
      if (!eventos) continue;
      tonadas += 1;
      // LA ANACRUSA: lo que suena antes de la primera barra no empieza en el 1. Sin esto, una tonada con una corchea de
      // entrada se medía entera a contratiempo.
      const antesDeLaBarra = cuerpo.replace(/^\s*$/gm, '').split('|')[0];
      const anacrusa = (parseTune(tonada.headers, antesDeLaBarra) || []).reduce((suma, evento) => suma + evento.dur, 0) % 16;
      const linea = []; const acordes = [];
      let paso = anacrusa ? 16 - anacrusa : 0;
      for (const evento of eventos) {
        if (evento.degree) linea.push({ paso, altura: SEMI_TO_DEGREE.indexOf(evento.degree), dur: evento.dur });
        const romano = evento.chord;
        if (romano) {
          const raiz = SEMI_TO_ROMAN.findIndex((nombre) => nombre.toLowerCase() === romano.toLowerCase());
          if (raiz >= 0) acordes.push({ paso, clases: new Set([raiz, (raiz + (romano === romano.toLowerCase() ? 3 : 4)) % 12, (raiz + 7) % 12]) });
        }
        paso += evento.dur;
      }
      // Los ligados se separan al parsear: dos eventos seguidos de la misma clase cuentan como una nota que sigue sonando.
      const unidas = [];
      for (const nota of linea) {
        const previa = unidas[unidas.length - 1];
        if (previa && previa.altura === nota.altura && previa.paso + previa.dur === nota.paso) previa.dur += nota.dur;
        else unidas.push({ ...nota });
      }
      const acordeEn = (pasoBuscado) => { let vigente = null; for (const acorde of acordes) { if (acorde.paso > pasoBuscado) break; vigente = acorde; } return vigente ? vigente.clases : null; };
      medirLinea(unidas, acordeEn, total);
    }
  }
  return { corpus: 'Nottingham (folk, 4/4)', tonadas, ...resumen(total) };
}

function corales() {
  const datos = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data-raw/jsb/jsb-chorales-16th.json'), 'utf8'));
  const total = { enLaParte: 0, fuera: 0, resuelven: 0, preparadas: 0, libres: 0, tendidasSinResolver: 0 };
  let piezas = 0;
  for (const conjunto of ['train', 'valid', 'test']) {
    for (const coral of datos[conjunto] || []) {
      piezas += 1;
      // La soprano en notas (la misma altura en semicorcheas seguidas es una nota que sigue sonando).
      const linea = [];
      coral.forEach((voces, paso) => {
        const soprano = Number(voces[0]);
        if (!Number.isFinite(soprano) || soprano <= 0) return;
        const previa = linea[linea.length - 1];
        if (previa && previa.altura === soprano && previa.paso + previa.dur === paso) previa.dur += 1;
        else linea.push({ paso, altura: soprano, dur: 1 });
      });
      // El acorde que suena: las cuatro voces si juntas forman una tríada o una cuatríada (la soprano lleva a menudo la 3.ª
      // que las otras omiten); si no, el de las tres de abajo, y la soprano es la que se sale.
      const acordeEn = (paso) => {
        const voces = coral[paso];
        if (!voces) return null;
        const abajo = new Set(voces.slice(1).filter((altura) => Number(altura) > 0).map(clase));
        const todas = new Set([...abajo, ...voces.slice(0, 1).filter((altura) => Number(altura) > 0).map(clase)]);
        return esAcordeDeTerceras(todas) ? todas : abajo;
      };
      medirLinea(linea, acordeEn, total);
    }
  }
  return { corpus: 'Corales de Bach (soprano contra A-T-B)', piezas, ...resumen(total) };
}

module.exports = { medirLinea, resumen };

if (require.main === module) {
  const filas = [nottingham(), corales()];
  if (process.argv.includes('--json')) { console.log(JSON.stringify(filas, null, 2)); process.exit(0); }
  console.log('corpus                                    notas en la parte   fuera del acorde   de ellas: resuelven · preparadas · libres');
  for (const fila of filas) {
    console.log(`${fila.corpus.padEnd(42)}${String(fila.enLaParte).padStart(10)}${(fila.fuera + ' %').padStart(18)}        ${fila.resuelven} % · ${fila.preparadas} % · ${fila.libres} % · tendidas sin resolver ${fila.tendidasSinResolver} %`);
  }
}

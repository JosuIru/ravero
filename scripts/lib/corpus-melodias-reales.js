/**
 * CORPUS DE MELODÍAS REALES (baile y coral) — las melodías de thesession y Nottingham (reels, jigs, hornpipes, polkas,
 * marchas, valses) y el soprano de los corales de Bach, como GRABACIONES del arnés para que los lectores las lean igual
 * que a Ravero. Salió de scripts/eval/control-melodia-real.js (2026-11-21) cuando una segunda vara las necesitó
 * (melodia-contra-lo-real.js, 2026-12-01): la carga vive aquí UNA vez. El pop real está en corpus-pop909.js.
 *
 * Fuentes en data-raw/ (no van al repo): thesession/tunes.json, nottingham/*.abc, jsb/jsb-chorales-16th.json.
 *
 * Uso: const reales = require('../lib/corpus-melodias-reales');
 *      for (const pieza of reales.bailes({ piezasPorTipo: 300 })) reales.grabacionDe(pieza.notas, 'celtic', pieza.cara);
 *      for (const pieza of reales.corales()) reales.grabacionDe(pieza.notas, 'classical', 'coral');
 */
'use strict';
const fs = require('fs');
const path = require('path');
const repo = path.resolve(__dirname, '..', '..');

const QUINTAS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const DESPLAZAMIENTO_DE_MODO = { major: 0, ionian: 0, mixolydian: -1, dorian: -2, minor: -3, aeolian: -3, phrygian: -4, locrian: -5, lydian: 1 };
function armaduraDe(tonalidad) {
  const coincide = /^([A-G][#b]?)\s*(.*)$/.exec(String(tonalidad || 'C').trim());
  if (!coincide) return {};
  const modoTexto = coincide[2].toLowerCase();
  let modo = 'major';
  if (/^m(in)?$|^min|^aeo/.test(modoTexto)) modo = 'minor';
  else if (/^mix/.test(modoTexto)) modo = 'mixolydian';
  else if (/^dor/.test(modoTexto)) modo = 'dorian';
  else if (/^phr/.test(modoTexto)) modo = 'phrygian';
  else if (/^lyd/.test(modoTexto)) modo = 'lydian';
  else if (/^loc/.test(modoTexto)) modo = 'locrian';
  const alteraciones = QUINTAS.indexOf(coincide[1]) - 7 + DESPLAZAMIENTO_DE_MODO[modo];
  const orden = alteraciones >= 0 ? 'FCGDAEB' : 'BEADGCF';
  const armadura = {};
  for (let indice = 0; indice < Math.abs(alteraciones); indice += 1) armadura[orden[indice]] = alteraciones >= 0 ? 1 : -1;
  return armadura;
}
const NATURAL = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Cuerpo ABC → [{altura, duracion}] en semicorcheas (L = unidad por defecto en fracción de redonda).
function notasDeAbc(cuerpo, unidad, armadura) {
  const notas = [];
  const texto = cuerpo.replace(/"[^"]*"/g, '').replace(/![^!]*!/g, '').replace(/\{[^}]*\}/g, '').replace(/%.*$/gm, '');
  let alteracionesDelCompas = {};
  let tresillo = 0;
  let indice = 0;
  let pendienteDeRitmo = null; // para > y <
  while (indice < texto.length) {
    const caracter = texto[indice];
    if (caracter === '|' || caracter === ':' ) { alteracionesDelCompas = {}; indice += 1; continue; }
    if (caracter === '(' && /\d/.test(texto[indice + 1] || '')) { tresillo = Number(texto[indice + 1]); indice += 2; continue; }
    if (caracter === '>' || caracter === '<') { pendienteDeRitmo = caracter; indice += 1; continue; }
    const acorde = caracter === '[' && /[\^_=A-Ga-g]/.test(texto[indice + 1] || '');
    const coincide = /^(\[)?((?:\^{1,2}|_{1,2}|=)?)([A-Ga-gz])([,']*)/.exec(texto.slice(indice));
    if (!coincide && !acorde) { indice += 1; continue; }
    let alturaMaxima = null;
    let longitud = 0;
    if (acorde) {
      const cierre = texto.indexOf(']', indice);
      const dentro = texto.slice(indice + 1, cierre);
      for (const nota of dentro.matchAll(/((?:\^{1,2}|_{1,2}|=)?)([A-Ga-g])([,']*)/g)) {
        const altura = alturaDe(nota[1], nota[2], nota[3]);
        if (alturaMaxima === null || altura > alturaMaxima) alturaMaxima = altura;
      }
      longitud = cierre + 1 - indice;
    } else {
      longitud = coincide[0].length;
      if (coincide[3] !== 'z') alturaMaxima = alturaDe(coincide[2], coincide[3], coincide[4]);
    }
    indice += longitud;
    const duracionTexto = /^(\d*)(\/*)(\d*)/.exec(texto.slice(indice));
    indice += duracionTexto[0].length;
    let factor = duracionTexto[1] ? Number(duracionTexto[1]) : 1;
    if (duracionTexto[2]) factor /= duracionTexto[3] ? Number(duracionTexto[3]) : 2 ** duracionTexto[2].length;
    let duracion = factor * unidad * 16;
    if (tresillo) { duracion = duracion * 2 / 3; tresillo -= 1; }
    if (pendienteDeRitmo && notas.length) {
      const anterior = notas[notas.length - 1];
      const total = anterior.duracion + duracion;
      anterior.duracion = pendienteDeRitmo === '>' ? total * 0.75 : total * 0.25;
      duracion = total - anterior.duracion;
      pendienteDeRitmo = null;
    }
    notas.push({ altura: alturaMaxima, duracion });
  }
  return notas;

  function alturaDe(alteracion, letra, octavas) {
    const base = letra.toUpperCase();
    let altura = 60 + NATURAL[base] + (letra === letra.toLowerCase() ? 12 : 0);
    for (const marca of octavas) altura += marca === ',' ? -12 : 12;
    let semitonos;
    if (alteracion) {
      semitonos = alteracion === '=' ? 0 : (alteracion[0] === '^' ? alteracion.length : -alteracion.length);
      alteracionesDelCompas[base] = semitonos;
    } else semitonos = base in alteracionesDelCompas ? alteracionesDelCompas[base] : (armadura[base] || 0);
    return altura + semitonos;
  }
}

// Línea → grabación falsa de 16 pasos por compás, como la que lee el juez (todo «verso»: CUMBRE-PLANA no se juzga).
// La pieza va tres veces seguidas: las melodías vienen sin expandir las repeticiones (AABB) y con una sola pasada no llegan
// a las 8 frases que pide el lector; repetirla no cambia ninguna proporción.
function grabacionDe(notas, genero, cara) {
  const porCompas = [];
  let inicio = 0;
  for (const nota of [...notas, ...notas, ...notas]) {
    const paso = Math.round(inicio);
    if (nota.altura !== null) {
      const compas = Math.floor(paso / 16);
      while (porCompas.length <= compas) porCompas.push({ seccion: 'verse', notas: { lead: [] } });
      porCompas[compas].notas.lead.push([paso % 16, nota.altura, Math.max(1, Math.round(nota.duracion)), 90]);
    }
    inicio += nota.duracion;
  }
  return { genero, cara, leadDeLaCara: null, porCompas };
}

// thesession: un ajuste por melodía, hasta `piezasPorTipo` por tipo de baile. Nottingham: X: por pieza, K: y L: en su cabecera.
function* bailes({ piezasPorTipo = 300 } = {}) {
  const sesiones = JSON.parse(fs.readFileSync(path.join(repo, 'data-raw/thesession/tunes.json'), 'utf8'));
  const vistas = new Set();
  const porTipo = {};
  for (const ajuste of sesiones) {
    if (vistas.has(ajuste.tune_id)) continue;
    vistas.add(ajuste.tune_id);
    porTipo[ajuste.type] = (porTipo[ajuste.type] || 0) + 1;
    if (porTipo[ajuste.type] > piezasPorTipo) continue;
    const modo = String(ajuste.mode || 'Cmajor').replace(/^([A-G][#b]?)/, '$1 ');
    yield { familia: `thesession:${ajuste.type}`, notas: notasDeAbc(ajuste.abc, 1 / 8, armaduraDe(modo)), cara: String(ajuste.type).replace(' ', '-') };
  }
  for (const archivo of fs.readdirSync(path.join(repo, 'data-raw/nottingham'))) {
    for (const pieza of fs.readFileSync(path.join(repo, 'data-raw/nottingham', archivo), 'utf8').split(/\n(?=X:)/)) {
      let armadura = {};
      let unidad = 1 / 8;
      let cuerpo = '';
      for (const linea of pieza.split('\n')) {
        const cabecera = /^([A-Z]):(.*)$/.exec(linea);
        if (cabecera) {
          if (cabecera[1] === 'K') armadura = armaduraDe(cabecera[2].trim().replace(/^([A-G][#b]?)/, '$1 '));
          if (cabecera[1] === 'L') { const [numerador, denominador] = cabecera[2].trim().split('/').map(Number); unidad = numerador / denominador; }
          continue;
        }
        cuerpo += linea + '\n';
      }
      yield { familia: `nottingham:${archivo.replace('.abc', '')}`, notas: notasDeAbc(cuerpo, unidad, armadura), cara: 'reel' };
    }
  }
}

// JSB: la voz más aguda a semicorcheas, notas iguales seguidas fundidas en una
function* corales() {
  const coralesDeBach = JSON.parse(fs.readFileSync(path.join(repo, 'data-raw/jsb/jsb-chorales-16th.json'), 'utf8'));
  for (const coral of [...coralesDeBach.train, ...coralesDeBach.valid, ...coralesDeBach.test]) {
    const notas = [];
    for (const acorde of coral) {
      const soprano = Array.isArray(acorde) && acorde.length ? Math.max(...acorde) : null;
      const ultima = notas[notas.length - 1];
      if (ultima && ultima.altura === soprano) ultima.duracion += 1; else notas.push({ altura: soprano, duracion: 1 });
    }
    yield { familia: 'bach:soprano', notas, cara: 'coral' };
  }
}

const disponible = () => ['data-raw/thesession/tunes.json', 'data-raw/nottingham', 'data-raw/jsb/jsb-chorales-16th.json'].every((ruta) => fs.existsSync(path.join(repo, ruta)));

module.exports = { armaduraDe, notasDeAbc, grabacionDe, bailes, corales, disponible };

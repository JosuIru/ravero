/**
 * CORPUS POP909 — 909 canciones de pop reales (MIDI: melodía, segunda voz y piano, con los pulsos marcados), como
 * GRABACIONES del arnés para que los lectores las lean igual que a Ravero (2026-11-21).
 * ============================================================================
 * Fuente: github.com/music-x-lab/POP909-Dataset (licencia MIT), clonado en data-raw/pop909/repo (no va al repo).
 * Cada canción en 4/4 se pone en la rejilla del motor (16 pasos por compás desde el primer tiempo fuerte de
 * beat_midi.txt) con `celdas` (paso:altura, para `desarrollo`) y `notas` (paso, altura, duración, para `melodia`), y
 * con la escala de su melodía en `armonia.melodia`, como el motor se la da al lector: las 5 clases que cubren el 90 % de
 * sus notas (pentatónica: 470 de 880) o, si no, las 7 más usadas. Sin escala, el paso de 3 st de la pentatónica cuenta
 * como salto y SALTARINA acusaba al 20 % del pop real; con ella, al 5 %.
 *
 * Uso: const pop909 = require('../lib/corpus-pop909'); for (const indice of pop909.indices()) pop909.grabacion(indice);
 */
'use strict';
const fs = require('fs');
const path = require('path');
const CARPETA = path.resolve(__dirname, '..', '..', 'data-raw/pop909/repo/POP909');

// ── MIDI mínimo: pistas con nombre, notas (tick de inicio, fin, altura) y mapa de tempo ──
function leerMidi(bufer) {
  let posicion = 0;
  const u32 = () => { const valor = bufer.readUInt32BE(posicion); posicion += 4; return valor; };
  const u16 = () => { const valor = bufer.readUInt16BE(posicion); posicion += 2; return valor; };
  const variable = () => { let valor = 0; let byte; do { byte = bufer[posicion++]; valor = (valor << 7) | (byte & 0x7f); } while (byte & 0x80); return valor; };
  if (bufer.toString('ascii', 0, 4) !== 'MThd') throw new Error('no es MIDI');
  posicion = 4; const largoDeCabecera = u32(); u16(); const numeroDePistas = u16(); const division = u16();
  posicion = 8 + largoDeCabecera;
  const pistas = []; const tempos = [];
  for (let indicePista = 0; indicePista < numeroDePistas; indicePista += 1) {
    if (bufer.toString('ascii', posicion, posicion + 4) !== 'MTrk') break;
    posicion += 4; const longitud = u32(); const fin = posicion + longitud;
    let tick = 0; let estado = 0; let nombre = ''; const abiertas = new Map(); const notas = [];
    while (posicion < fin) {
      tick += variable();
      let byte = bufer[posicion];
      if (byte & 0x80) { estado = byte; posicion += 1; }
      if (estado === 0xff) {
        const tipo = bufer[posicion++]; const largo = variable();
        if (tipo === 0x03) nombre = bufer.toString('latin1', posicion, posicion + largo);
        if (tipo === 0x51) tempos.push({ tick, microsegundos: (bufer[posicion] << 16) | (bufer[posicion + 1] << 8) | bufer[posicion + 2] });
        posicion += largo; estado = 0; continue;
      }
      if (estado === 0xf0 || estado === 0xf7) { posicion += variable(); estado = 0; continue; }
      const tipoDeEvento = estado & 0xf0;
      const primero = bufer[posicion++];
      const segundo = (tipoDeEvento === 0xc0 || tipoDeEvento === 0xd0) ? 0 : bufer[posicion++];
      if (tipoDeEvento === 0x90 && segundo > 0) abiertas.set(primero, { tick, fuerza: segundo });
      else if (tipoDeEvento === 0x80 || (tipoDeEvento === 0x90 && segundo === 0)) {
        if (abiertas.has(primero)) { const abierta = abiertas.get(primero); notas.push({ inicio: abierta.tick, fin: tick, altura: primero, fuerza: abierta.fuerza }); abiertas.delete(primero); }
      }
    }
    posicion = fin;
    pistas.push({ nombre, notas });
  }
  tempos.sort((a, b) => a.tick - b.tick);
  const segundosDe = (tickBuscado) => {
    let segundos = 0; let tickPrevio = 0; let microsegundos = 500000;
    for (const cambio of tempos) {
      if (cambio.tick >= tickBuscado) break;
      segundos += (cambio.tick - tickPrevio) * microsegundos / division / 1e6; tickPrevio = cambio.tick; microsegundos = cambio.microsegundos;
    }
    return segundos + (tickBuscado - tickPrevio) * microsegundos / division / 1e6;
  };
  return { pistas, segundosDe };
}

// segundos → posición en pulsos (interpolando entre los pulsos de beat_midi.txt)
function grabacion(indice) {
  const directorio = path.join(CARPETA, indice);
  const pulsos = fs.readFileSync(path.join(directorio, 'beat_midi.txt'), 'utf8').trim().split('\n').map((linea) => linea.trim().split(/\s+/).map(Number));
  const tiempos = pulsos.map((fila) => fila[0]);
  const primerCompas = pulsos.findIndex((fila) => fila[2] === 1);
  const compases = [];
  for (let indicePulso = primerCompas; indicePulso < pulsos.length; indicePulso += 1) if (pulsos[indicePulso][2] === 1) compases.push(indicePulso);
  const pulsosPorCompas = compases.length > 1 ? Math.round((compases[compases.length - 1] - compases[0]) / (compases.length - 1)) : 4;
  if (pulsosPorCompas !== 4) return null;   // solo 4/4: la rejilla del motor
  const pulsoDe = (segundos) => {
    let bajo = 0; let alto = tiempos.length - 1;
    if (segundos <= tiempos[0]) return (segundos - tiempos[0]) / (tiempos[1] - tiempos[0]);
    if (segundos >= tiempos[alto]) return alto + (segundos - tiempos[alto]) / (tiempos[alto] - tiempos[alto - 1]);
    while (alto - bajo > 1) { const medio = (bajo + alto) >> 1; if (tiempos[medio] <= segundos) bajo = medio; else alto = medio; }
    return bajo + (segundos - tiempos[bajo]) / (tiempos[alto] - tiempos[bajo]);
  };
  const { pistas, segundosDe } = leerMidi(fs.readFileSync(path.join(directorio, `${indice}.mid`)));
  const nombreDePista = { MELODY: 'melody', BRIDGE: 'bridge', PIANO: 'piano' };
  const porCompas = [];
  for (const pista of pistas) {
    const clave = nombreDePista[pista.nombre.trim().toUpperCase()];
    if (!clave) continue;
    for (const nota of pista.notas) {
      const paso = Math.round((pulsoDe(segundosDe(nota.inicio)) - primerCompas) * 4);
      const pasoFinal = Math.round((pulsoDe(segundosDe(nota.fin)) - primerCompas) * 4);
      if (paso < 0) continue;
      const compas = Math.floor(paso / 16);
      while (porCompas.length <= compas) porCompas.push({ seccion: 'verse', celdas: {}, notas: {} });
      const fila = porCompas[compas];
      fila.celdas[clave] = (fila.celdas[clave] ? fila.celdas[clave] + ',' : '') + `${paso % 16}:${nota.altura}`;
      (fila.notas[clave] = fila.notas[clave] || []).push([paso % 16, nota.altura, Math.max(1, pasoFinal - paso), nota.fuerza]);   // la fuerza con que se tocó (velocity MIDI)
    }
  }
  // la escala de la melodía, como el motor se la da al lector (armonia.melodia): las 5 clases que cubren ≥ 90 % de sus notas
  // (pentatónica) o, si no, las 7 más usadas
  const usoPorClase = new Array(12).fill(0);
  for (const fila of porCompas) for (const [, altura] of fila.notas.melody || []) usoPorClase[altura % 12] += 1;
  const ordenadas = usoPorClase.map((veces, clase) => [clase, veces]).sort((a, b) => b[1] - a[1]);
  const totalDeNotas = usoPorClase.reduce((suma, veces) => suma + veces, 0) || 1;
  const cinco = ordenadas.slice(0, 5).reduce((suma, [, veces]) => suma + veces, 0) / totalDeNotas;
  const escala = ordenadas.slice(0, cinco >= 0.9 ? 5 : 7).map(([clase]) => clase);
  for (const fila of porCompas) fila.armonia = { melodia: escala };
  // Los acordes anotados (chord_midi.txt: inicio, fin, «Raíz:tipo» o N), puestos en su compás: fila.acordes = [[paso, raíz 0-11, tipo]].
  const CLASE_DE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  try {
    for (const linea of fs.readFileSync(path.join(directorio, 'chord_midi.txt'), 'utf8').trim().split('\n')) {
      const [inicio, , nombre] = linea.trim().split(/\s+/);
      const leido = /^([A-G])([#b]?):(.+)$/.exec(String(nombre || ''));
      if (!leido) continue;
      const paso = Math.round((pulsoDe(Number(inicio)) - primerCompas) * 4);
      if (paso < 0 || Math.floor(paso / 16) >= porCompas.length) continue;
      const raiz = (CLASE_DE[leido[1]] + (leido[2] === '#' ? 1 : leido[2] === 'b' ? -1 : 0) + 12) % 12;
      (porCompas[Math.floor(paso / 16)].acordes = porCompas[Math.floor(paso / 16)].acordes || []).push([paso % 16, raiz, leido[3]]);
    }
  } catch (error) { /* sin anotación de acordes: la canción se queda sin ellos */ }
  return { genero: 'pop', cara: 'radio', leadDeLaCara: 'melody', porCompas };
}


const disponible = () => fs.existsSync(CARPETA);
const indices = () => (disponible() ? fs.readdirSync(CARPETA).filter((nombre) => /^\d{3}$/.test(nombre)).sort() : []);
module.exports = { disponible, indices, grabacion, leerMidi };

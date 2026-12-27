'use strict';
// El .mid acaba en el compás pedido y sin pedirlo sale el arrangement entero (src/export/midi-export.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const TICKS_POR_COMPAS = 1920;
function exportador() {
  const nota = (startStep, durationSteps) => ({ startStep, durationSteps, pitch: 60, velocity: 100 });
  const ventana = {
    state: { bpm: 120 },
    midiClips: { corto: { notes: [nota(0, 4)] }, cruza: { notes: [nota(0, 4), nota(28, 16)] }, fuera: { notes: [nota(0, 4)] } },
    _arrangementState: { arrangementState: { clips: [
      { trackId: 'bass', startBar: 0, durationBars: 2, midiClipId: 'corto' },
      { trackId: 'bass', startBar: 2, durationBars: 2, midiClipId: 'cruza' },   // su 2.ª nota empieza en el 3,75 y dura un compás
      { trackId: 'pad', startBar: 4, durationBars: 2, midiClipId: 'fuera' },
      { trackId: 'kick', startBar: 3, durationBars: 2, patternId: 0 },
    ] } },
    PatternBank: { getPattern: () => ({ steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] }) },
  };
  const contexto = vm.createContext({ window: ventana, Blob: class { constructor(partes) { this.bytes = partes[0]; } }, Uint8Array, console });
  for (const archivo of ['src/lib/resolucion-de-clip.js', 'src/export/midi-export.js']) {
    vm.runInContext(fs.readFileSync(rutaDe(archivo), 'utf8'), contexto);
  }
  return ventana.MidiExport;
}
function rutaDe(archivo) {
  const raiz = path.join(__dirname, '..', '..');
  if (fs.existsSync(path.join(raiz, archivo))) return path.join(raiz, archivo);
  const indice = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  return path.join(raiz, indice.match(new RegExp(`src="([^"]*${path.basename(archivo)})`))[1]);
}
/** [{ nombre, encendidas, apagadas, ultimoTick }] de cada pista del .mid. */
function pistasDe(blob) {
  const datos = Buffer.from(blob.bytes);
  const pistas = [];
  for (let inicio = 14; inicio < datos.length;) {
    const fin = inicio + 8 + datos.readUInt32BE(inicio + 4);
    const pista = { nombre: '', encendidas: 0, apagadas: 0, ultimoTick: 0 };
    let tick = 0;
    for (let posicion = inicio + 8; posicion < fin;) {
      let espera = 0;
      let byte;
      do { byte = datos[posicion]; posicion += 1; espera = espera * 128 + (byte & 127); } while (byte & 128);
      tick += espera;
      if (datos[posicion] === 0xff) {
        const largo = datos[posicion + 2];
        if (datos[posicion + 1] === 3) pista.nombre = datos.toString('latin1', posicion + 3, posicion + 3 + largo);
        posicion += 3 + largo;
      } else {
        if (datos[posicion] >> 4 === 9) pista.encendidas += 1; else pista.apagadas += 1;
        pista.ultimoTick = tick;
        posicion += 3;
      }
    }
    pistas.push(pista);
    inicio = fin;
  }
  return pistas;
}

test('con compases, nada pasa del final y no queda ninguna nota colgada', () => {
  const pistas = pistasDe(exportador().buildMidiBlob({ compases: 4 }));
  assert.deepEqual(pistas.map((pista) => pista.nombre), ['Ravero', 'bass', 'kick']);
  assert.equal(pistas[1].encendidas, 3);
  assert.equal(pistas[2].encendidas, 4);
  assert.equal(Math.max(...pistas.map((pista) => pista.ultimoTick)), 4 * TICKS_POR_COMPAS);
  for (const pista of pistas) assert.equal(pista.encendidas, pista.apagadas, pista.nombre);
});

test('sin compases, el arrangement entero', () => {
  const pistas = pistasDe(exportador().buildMidiBlob());
  assert.deepEqual(pistas.map((pista) => pista.nombre), ['Ravero', 'bass', 'pad', 'kick']);
  assert.equal(pistas[3].encendidas, 8);
});

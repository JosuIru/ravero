'use strict';
/**
 * Parser MIDI mínimo (Standard MIDI File) sin dependencias.
 *
 * Solo extrae lo necesario para ingestar percusión: eventos note-on (con
 * velocity > 0), su nota y su tick absoluto, más ticksPerQuarter. Ignora
 * tempo, control changes, pitch bend, etc. Soporta running status, meta y
 * sysex (los salta correctamente para no desincronizar el stream).
 *
 * Devuelve: { ticksPerQuarter, notes: [{ tick, note, velocity, channel }] }
 * (notas de TODOS los tracks fusionadas, ordenadas por tick).
 */

function readVarLen(buf, pos) {
  let value = 0;
  let byte;
  do {
    byte = buf[pos++];
    value = (value << 7) | (byte & 0x7f);
  } while (byte & 0x80);
  return { value, pos };
}

function parseMidi(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (buf.length < 14 || buf.toString('ascii', 0, 4) !== 'MThd') {
    throw new Error('No es un Standard MIDI File (falta MThd)');
  }
  const division = buf.readUInt16BE(12); // ticks por negra (asumimos no-SMPTE)
  const ticksPerQuarter = (division & 0x8000) ? 480 : division;

  const notes = [];
  let pos = 14;

  while (pos + 8 <= buf.length) {
    const chunkType = buf.toString('ascii', pos, pos + 4);
    const chunkLen = buf.readUInt32BE(pos + 4);
    pos += 8;
    const chunkEnd = pos + chunkLen;
    if (chunkType !== 'MTrk') { pos = chunkEnd; continue; }

    let absTick = 0;
    let runningStatus = 0;
    let p = pos;
    while (p < chunkEnd) {
      const dt = readVarLen(buf, p);
      absTick += dt.value;
      p = dt.pos;

      let status = buf[p];
      if (status & 0x80) {
        p += 1;
        runningStatus = status;
      } else {
        status = runningStatus; // running status: reutiliza el anterior
      }

      const high = status & 0xf0;
      const channel = status & 0x0f;

      if (status === 0xff) {
        // meta: type + varlen length + data
        p += 1; // type
        const len = readVarLen(buf, p);
        p = len.pos + len.value;
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen(buf, p);
        p = len.pos + len.value;
      } else if (high === 0x90) {
        const note = buf[p];
        const velocity = buf[p + 1];
        p += 2;
        if (velocity > 0) notes.push({ tick: absTick, note, velocity, channel });
      } else if (high === 0x80) {
        p += 2; // note-off: ignoramos
      } else if (high === 0xa0 || high === 0xb0 || high === 0xe0) {
        p += 2; // aftertouch poly / control change / pitch bend: 2 bytes data
      } else if (high === 0xc0 || high === 0xd0) {
        p += 1; // program change / channel aftertouch: 1 byte data
      } else {
        p += 1; // desconocido: avanzar 1 para no colgarse
      }
    }
    pos = chunkEnd;
  }

  notes.sort((a, b) => a.tick - b.tick);
  return { ticksPerQuarter, notes };
}

module.exports = { parseMidi };

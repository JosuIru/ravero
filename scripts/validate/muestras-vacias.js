#!/usr/bin/env node
/**
 * MUESTRAS VACÍAS — ¿hay archivos de los manifests SIN AUDIO dentro?
 * ============================================================================
 * POR QUÉ EXISTE (2026-10-22). Cuatro notas pp del trombón (Mi2, Fa2, Sol2, Re3) eran flac de
 * 8 KB sin una sola muestra de audio desde el 09-09: el troceo recortó el silencio a −50 dB y
 * las notas pp pican a −40, así que se las comió enteras. Ningún guardián lo dijo en 43 días:
 * deploy-samples-presentes comprueba que el archivo EXISTA, check:mudas busca código que nadie
 * llama, y el instrumento "sonaba" (con la capa mf). Un archivo vacío es un fallo que ni rompe
 * el build ni se oye como error: la nota falta y ya.
 *
 * QUÉ HACE, sin decodificar (4.500 archivos en ~1 s): lee la cabecera de cada archivo que
 * nombra un manifest y saca cuántas muestras declara —STREAMINFO en FLAC (total_samples, 36
 * bits), el tamaño del chunk `data` en WAV— y acusa si son 0, si no llegan a 10 ms, o si el
 * archivo pesa menos de 1 KB. Un FLAC con total_samples = 0 ("length unknown" en `file`) es
 * justamente la firma de los cuatro del trombón: ffmpeg lo codifica así cuando no recibe audio.
 * OGG/MP3 no llevan cuenta en cabecera: solo se mira el tamaño (<1 KB).
 *
 * Uso:  node scripts/validate/muestras-vacias.js            # todos los manifests
 *       node scripts/validate/muestras-vacias.js trombone   # uno
 * Sale con código 1 si hay alguna vacía. Está en `npm run check`.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', '..');
const CARPETA = path.join(RAIZ, 'assets', 'multisamples');
const MINIMO_MS = 10;

function muestrasDeclaradas(ruta) {
  const fd = fs.openSync(ruta, 'r');
  try {
    const cab = Buffer.alloc(64);
    const leidos = fs.readSync(fd, cab, 0, 64, 0);
    if (leidos < 12) return { muestras: 0, sr: 0, formato: 'corto' };
    if (cab.toString('ascii', 0, 4) === 'fLaC') {
      // Primer bloque de metadatos = STREAMINFO (obligatorio): 4 bytes de cabecera + 34 de datos.
      // sample rate: 20 bits desde el byte 18; total_samples: 36 bits, los 4 bajos del byte 21 + 4 bytes.
      const sr = (cab[18] << 12) | (cab[19] << 4) | (cab[20] >> 4);
      const total = ((cab[21] & 0x0f) * 2 ** 32) + cab.readUInt32BE(22);
      return { muestras: total, sr, formato: 'flac' };
    }
    if (cab.toString('ascii', 0, 4) === 'RIFF' && cab.toString('ascii', 8, 12) === 'WAVE') {
      // Recorre los chunks hasta `data`: tamaño / (canales × bytes por muestra).
      const tam = fs.fstatSync(fd).size;
      const buf = Buffer.alloc(Math.min(tam, 4096));
      fs.readSync(fd, buf, 0, buf.length, 0);
      let pos = 12; let canales = 1; let bits = 16; let sr = 0;
      while (pos + 8 <= buf.length) {
        const id = buf.toString('ascii', pos, pos + 4); const largo = buf.readUInt32LE(pos + 4);
        if (id === 'fmt ') { canales = buf.readUInt16LE(pos + 10); sr = buf.readUInt32LE(pos + 12); bits = buf.readUInt16LE(pos + 22); }
        if (id === 'data') return { muestras: Math.floor(largo / Math.max(1, canales * (bits / 8))), sr, formato: 'wav' };
        pos += 8 + largo + (largo & 1);
      }
      return { muestras: NaN, sr, formato: 'wav sin data' };
    }
    return { muestras: NaN, sr: 0, formato: 'otro' };
  } finally {
    fs.closeSync(fd);
  }
}

function main() {
  const soloBancos = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const manifests = fs.readdirSync(CARPETA).filter((n) => n.endsWith('-manifest.json'))
    .filter((n) => !soloBancos.length || soloBancos.includes(n.replace('-manifest.json', '')));
  const vacias = []; let total = 0; const vistos = new Set();
  for (const nombre of manifests) {
    const banco = nombre.replace('-manifest.json', '');
    let manifest;
    try { manifest = JSON.parse(fs.readFileSync(path.join(CARPETA, nombre), 'utf8')); } catch (e) { continue; }
    for (const entrada of manifest.files || []) {
      const archivo = typeof entrada === 'string' ? entrada : entrada && entrada.file;
      if (!archivo || vistos.has(archivo)) continue;
      vistos.add(archivo); total += 1;
      const ruta = path.join(RAIZ, archivo);
      if (!fs.existsSync(ruta)) continue;   // eso lo acusa deploy-samples-presentes / check:bancosgit
      const peso = fs.statSync(ruta).size;
      const info = muestrasDeclaradas(ruta);
      const ms = (info.sr && Number.isFinite(info.muestras)) ? (info.muestras / info.sr) * 1000 : NaN;
      if (peso < 1024) vacias.push(`${banco}: ${archivo} — ${peso} bytes`);
      else if (Number.isFinite(info.muestras) && info.muestras === 0) vacias.push(`${banco}: ${archivo} — ${info.formato} con 0 muestras declaradas (midi ${entrada.midi})`);
      else if (Number.isFinite(ms) && ms < MINIMO_MS) vacias.push(`${banco}: ${archivo} — ${ms.toFixed(1)} ms (midi ${entrada.midi})`);
    }
  }
  if (vacias.length) {
    console.log(`✗ MUESTRAS VACÍAS: ${vacias.length} de ${total} archivos no llevan audio:`);
    for (const linea of vacias) console.log(`    · ${linea}`);
    console.log('  La nota existe en el manifest pero no suena. Reexportarla del material en bruto (ver\n  la cabecera de scripts/build-winds-velocity-layers.py: las pp necesitan umbral de silencio más bajo).');
    process.exit(1);
  }
  console.log(`✓ Muestras vacías: ninguna (${total} archivos de ${manifests.length} manifests con audio dentro).`);
}

main();

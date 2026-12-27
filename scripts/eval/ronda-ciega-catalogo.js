#!/usr/bin/env node
/**
 * RONDA CIEGA — catálogo de parejas motor ↔ referencia real (PLAN-DIEZ §0 y F10.2, 2026-10-16)
 * ================================================================================================
 * El 10 artístico del plan no lo da ninguna vara: lo da el usuario sin saber cuál es cuál. Esto empareja,
 * por género, el último snapshot de renders del motor (reportes/oido/wav/snapshot-FECHA/GENERO-sN.wav, los deja
 * `npm run snapshot:renders`) con las referencias REALES del usuario en referencias/<genero>/*.{mp3,wav,ogg,
 * flac,webm} (su colección, fuera del repo: .gitignore; las graba `npm run grabar -- --genero=X`, y webm es lo
 * que deja «Grabar una pestaña»). Lo sirve el dev-server en /__dev/ronda-ciega.json para
 * ronda-ciega.html. Sin referencias no hay ronda: la carpeta vacía es la respuesta.
 */
'use strict';
const fs = require('fs'); const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');
const CARPETA_WAV = path.join(RAIZ, 'reportes/oido/wav');
const snapshots = fs.existsSync(CARPETA_WAV) ? fs.readdirSync(CARPETA_WAV).filter((d) => d.startsWith('snapshot-')).sort() : [];
const snapshot = snapshots[snapshots.length - 1] || null;
const referencias = path.join(RAIZ, 'referencias');
const parejas = [];
// Para cada género, el snapshot MÁS RECIENTE QUE LO TENGA: uno parcial (`npm run snapshot:renders -- goa`) no tapa
// a los demás géneros del último completo.
const renderDelSnapshotMasReciente = (genero) => {
  for (const candidato of [...snapshots].reverse()) {
    const motor = fs.readdirSync(path.join(CARPETA_WAV, candidato)).filter((a) => a.startsWith(genero + '-s') && a.endsWith('.wav'));
    if (motor.length) return motor.map((render) => `reportes/oido/wav/${candidato}/${render}`);
  }
  return [];
};
if (snapshot && fs.existsSync(referencias)) {
  for (const genero of fs.readdirSync(referencias).filter((d) => fs.statSync(path.join(referencias, d)).isDirectory())) {
    const reales = fs.readdirSync(path.join(referencias, genero)).filter((a) => /\.(mp3|wav|ogg|oga|opus|webm|flac|m4a)$/i.test(a));
    for (const real of reales) for (const motor of renderDelSnapshotMasReciente(genero)) parejas.push({ genero, motor, referencia: `referencias/${genero}/${real}` });
  }
}
process.stdout.write(JSON.stringify({ snapshot, generosConReferencia: [...new Set(parejas.map((p) => p.genero))], parejas }));

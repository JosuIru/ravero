/**
 * LECTOR "zonas-de-banco" — ¿suena todo lo que tiene un banco de percusión, o solo un rincón? (2026-10-31)
 * ================================================================================================
 * En un banco percutido cada nota es OTRO golpe, no otra altura. Si crece y el generador sigue pidiendo sus notas
 * de antes, lo nuevo no suena nunca y nadie lo oye: metal-perc tocó 4 de sus 14 golpes durante meses («más variedad
 * de graves, cencerros… ¿o es mi paranoia?»). Cuenta, por pista y banco, cuántas zonas del manifest reciben alguna nota.
 *   BANCO_INFRAUTILIZADO  con ≥ 32 notas, suena menos de la mitad de sus zonas.
 *   ZONAS_DE_BANCO        el resumen, para leerlo.
 *   npm run censo -- --lectores=zonas-de-banco --genres=arabic,industrial --canciones=2
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..', '..');
const NOTAS_MINIMAS = 32;
// Aquí una canción enseña poco a propósito: metal-perc saca un juego por canción (juegoDeChapa, la variedad se ve
// entre canciones) y el timbal es afinado: sus notas son la armonía, no golpes distintos.
const POCAS_ZONAS_A_PROPOSITO = new Set(['metal-perc', 'timpani']);

function zonasDelManifest(url) {
  try {
    const { files } = JSON.parse(fs.readFileSync(path.join(RAIZ, url), 'utf8'));
    const bordes = new Map();
    for (const { midi, midiHigh } of files) bordes.set(midi, midiHigh ?? midi);
    return [...bordes.entries()].sort((a, b) => a[0] - b[0]);
  } catch (error) { return null; }   // sin manifest no se juzga
}

module.exports = {
  nombre: 'zonas-de-banco',
  pregunta: '¿suena todo un banco de percusión o solo unas pocas de sus zonas?',
  leer(grabacion) {
    const hallazgos = [];
    for (const { pista, banco, manifest, alturas } of Object.values(grabacion.percusionConBanco || {})) {
      const zonas = manifest && zonasDelManifest(manifest);
      if (!zonas) continue;
      let notas = 0;
      const tocadas = new Set();
      for (const [altura, veces] of Object.entries(alturas)) {
        notas += veces;
        const zona = zonas.find(([baja], indice) => Number(altura) >= baja && (!zonas[indice + 1] || Number(altura) < zonas[indice + 1][0])) || zonas[0];
        tocadas.add(zona[0]);
      }
      if (notas < NOTAS_MINIMAS) continue;
      hallazgos.push({
        clase: tocadas.size * 2 < zonas.length && !POCAS_ZONAS_A_PROPOSITO.has(banco) ? 'BANCO_INFRAUTILIZADO' : 'ZONAS_DE_BANCO', pista,
        detalle: `${pista}@${banco}: ${tocadas.size}/${zonas.length} zonas · ${notas} notas · alturas ${Object.keys(alturas).join(',')}`,
      });
    }
    return hallazgos;
  },
};

module.exports.autoprueba = function autoprueba() {
  const conAlturas = (alturas) => ({ percusionConBanco: { 'perc@conga': { pista: 'perc', banco: 'conga', manifest: 'assets/multisamples/conga-manifest.json', alturas } } });
  const unRincon = module.exports.leer(conAlturas({ 55: 40 }))[0] || { clase: '(nada)' };
  const entero = module.exports.leer(conAlturas({ 55: 10, 57: 10, 59: 10, 60: 10, 62: 10, 64: 10 }))[0] || { clase: '(nada)' };
  return { ok: unRincon.clase === 'BANCO_INFRAUTILIZADO' && entero.clase === 'ZONAS_DE_BANCO', detalle: `una zona → ${unRincon.clase} · casi todas → ${entero.clase}` };
};

/**
 * NODE CON AUDIO — qué binario de Node puede renderizar con el motor (node-web-audio-api).
 * ============================================================================
 * componer-node.js exige Node ≥ 22.12 para --wav/--stems; el node por defecto de la máquina
 * suele ser más viejo. Esto devuelve la ruta a uno que sirva: NODE22 si se pasa, el actual si
 * vale, o el más nuevo de ~/.nvm que cumpla. Lo usan los scripts que renderizan audio sin
 * Chrome (render-previas-apps.js, render-catalogo-tonos.js).
 *
 * Las versiones se comparan por NÚMEROS: como texto, "v22.6.0" va detrás de "v22.12.0" y se
 * elegía la que no sirve (pasó el 2026-09-24: diez previas fallidas).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

function versionComoNumeros(version) { return String(version).replace(/^v/, '').split('.').map(Number); }
function versionSirve(version) { const [mayor, menor] = versionComoNumeros(version); return mayor > 22 || (mayor === 22 && menor >= 12); }
function compararVersiones(versionA, versionB) {
  const numerosA = versionComoNumeros(versionA);
  const numerosB = versionComoNumeros(versionB);
  for (let indice = 0; indice < 3; indice += 1) if (numerosA[indice] !== numerosB[indice]) return numerosA[indice] - numerosB[indice];
  return 0;
}

function buscarNodeConAudio() {
  if (process.env.NODE22) return process.env.NODE22;
  if (versionSirve(process.versions.node)) return process.execPath;
  const carpetaNvm = path.join(os.homedir(), '.nvm', 'versions', 'node');
  const candidatas = fs.existsSync(carpetaNvm) ? fs.readdirSync(carpetaNvm).filter(versionSirve).sort(compararVersiones) : [];
  if (!candidatas.length) throw new Error('hace falta Node ≥ 22.12 (NODE22=/ruta/al/node)');
  return path.join(carpetaNvm, candidatas[candidatas.length - 1], 'bin', 'node');
}

module.exports = { buscarNodeConAudio, versionSirve };

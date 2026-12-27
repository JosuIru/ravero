#!/usr/bin/env node
/**
 * GUARDIÁN: nadie lee `__autoDjManaged` a pelo.
 *
 * Ese flag respondía a dos preguntas incompatibles ("¿puedo pisar este clip?" y "¿nació
 * del motor?") y por eso hubo que partirlo en `origin` + `editState` (src/arrangement/
 * clip-ownership.js). Cada lectura cruda que se cuele reintroduce la ambigüedad: en el
 * mejor caso el AutoDJ reescribe un clip que el usuario había capturado; en el peor, la
 * poda por cambio de género se lleva su canción por delante.
 *
 * Quien necesite preguntar, que use el predicado que dice en su nombre qué pregunta:
 *   window.esClipReescribiblePorElMotor(clip)  → ¿puede el motor pisarlo?
 *   window.esClipDelMotor(clip)                → ¿nació del motor?
 *   window.ClipOwnership.marcarComoDelMotor(clip) → sellar uno recién sembrado
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '../..');
const PERMITIDOS = new Set(['src/arrangement/clip-ownership.js']);
const PATRON = /\.__autoDjManaged/;

function recorrer(dir, encontrados) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entrada.name === 'node_modules' || entrada.name.startsWith('.')) continue;
    const completa = path.join(dir, entrada.name);
    if (entrada.isDirectory()) { recorrer(completa, encontrados); continue; }
    if (!entrada.name.endsWith('.js')) continue;
    const relativa = path.relative(RAIZ, completa);
    if (PERMITIDOS.has(relativa)) continue;
    const lineas = fs.readFileSync(completa, 'utf8').split('\n');
    lineas.forEach((linea, indice) => {
      // Los comentarios pueden nombrarlo: explicar la historia del flag es legítimo.
      const sinComentario = linea.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '');
      if (PATRON.test(sinComentario)) {
        encontrados.push(`${relativa}:${indice + 1}  ${linea.trim()}`);
      }
    });
  }
}

const encontrados = [];
recorrer(path.join(RAIZ, 'src'), encontrados);
const appJs = path.join(RAIZ, 'app.js');
if (fs.existsSync(appJs)) {
  fs.readFileSync(appJs, 'utf8').split('\n').forEach((linea, indice) => {
    const sinComentario = linea.replace(/\/\/.*$/, '');
    if (PATRON.test(sinComentario)) encontrados.push(`app.js:${indice + 1}  ${linea.trim()}`);
  });
}

if (encontrados.length > 0) {
  console.error('\n✗ Lecturas crudas de __autoDjManaged (usa los predicados de clip-ownership.js):\n');
  for (const linea of encontrados) console.error('  ' + linea);
  console.error('\n  ¿Puede el motor pisarlo?  → window.esClipReescribiblePorElMotor(clip)');
  console.error('  ¿Nació del motor?         → window.esClipDelMotor(clip)\n');
  process.exit(1);
}
console.log('✓ Propiedad de clips: nadie lee __autoDjManaged a pelo.');

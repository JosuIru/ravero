#!/usr/bin/env node
/**
 * EL MANDO SIN CLOUDFLARE, AL DEPLOY (2026-12-22): deja en web-deploy/mando/ la página del mando, la sala que corre
 * dentro de Ravero y el presentador en PHP. Se construye en el repo hermano (mando-ravero/rele-nube/directa).
 * Sin ese repo al lado no se toca lo que hubiera: Ravero funciona igual, solo que sin la vía directa.
 * La carpeta mando/datos la crea el servidor: aquí no existe y no se sube nunca.
 * Uso: node scripts/deploy/preparar-mando-directo.js   (lo llama `npm run deploy:preparar`)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repo = path.resolve(__dirname, '..', '..');
const releNube = path.join(process.env.MANDO_RAVERO || path.resolve(repo, '..', 'mando-ravero'), 'rele-nube');
const destino = path.join(repo, 'web-deploy', 'mando');

if (!fs.existsSync(path.join(releNube, 'directa', 'construir.js'))) {
  console.warn('  ⚠ no está mando-ravero al lado: web-deploy/mando/ se queda como estaba');
  process.exit(0);
}
const construccion = spawnSync('npm', ['run', '-s', 'construir:directa'], { cwd: releNube, encoding: 'utf8' });
if (construccion.status !== 0) {
  console.error(construccion.stdout + construccion.stderr);
  console.error('No se pudo construir el mando sin Cloudflare.');
  process.exit(1);
}
fs.rmSync(destino, { recursive: true, force: true });
fs.cpSync(path.join(releNube, 'directa', 'dist'), destino, { recursive: true });
console.log('mando sin Cloudflare en web-deploy/mando/');

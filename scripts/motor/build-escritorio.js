#!/usr/bin/env node
/**
 * LA INTERFAZ DE RAVERO COMPOSER DE ESCRITORIO.
 *
 * La app de escritorio (escritorio/composer, Tauri) muestra la MISMA página sin red que el
 * dispositivo de Max for Live (build-m4l.js: motor y datos embebidos, la misma canción que la web,
 * medido por `npm run check:sinred`). Aquí solo se copia a dist/escritorio/ como index.html, sin el
 * patch de Max. La salida MIDI la pone la app (src/motor/composer-ui.js → puertoDeTauri).
 *
 *   node scripts/motor/build-escritorio.js          # construye el motor web y la carpeta sin red
 *   node scripts/motor/build-escritorio.js --sin-motor
 *   cd escritorio/composer && cargo tauri build     # el instalador (.deb, AppImage)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repo = path.resolve(__dirname, '..', '..');
const origen = path.join(repo, 'dist', 'm4l', 'Ravero Composer');
const salida = path.join(repo, 'dist', 'escritorio');

const construccion = spawnSync('node', ['scripts/motor/build-m4l.js', ...(process.argv.includes('--sin-motor') ? ['--sin-motor'] : [])], { cwd: repo, stdio: 'inherit' });
if (construccion.status !== 0) process.exit(construccion.status || 1);

fs.rmSync(salida, { recursive: true, force: true });
fs.cpSync(origen, salida, { recursive: true, filter: (ruta) => !ruta.endsWith('.maxpat') });
fs.renameSync(path.join(salida, 'composer.html'), path.join(salida, 'index.html'));
console.log('dist/escritorio/ lista para `cargo tauri build` en escritorio/composer');

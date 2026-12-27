#!/usr/bin/env node
/**
 * LAS DESCARGAS Y LA DEMO DE JUEGO, AL DEPLOY (2026-09-30). Deja en web-deploy/ lo que enlaza la
 * página de apps y que no sale de `deploy:preparar`:
 *
 *   web-deploy/juego/                                  la demo de música adaptativa (npm run motor:juego)
 *   web-deploy/descargas/ravero-composer-max-for-live.zip   el dispositivo sin red (npm run motor:m4l)
 *   web-deploy/descargas/ravero-composer_amd64.deb          la app de escritorio (Tauri)
 *   web-deploy/descargas/ravero-composer_amd64.AppImage (si Tauri consigue empaquetarla)
 *   web-deploy/descargas/mando-ravero.apk               la app de Android del mando (el APK ya compilado
 *                                                      del repo hermano mando-ravero; aquí no se compila)
 *   web-deploy/descargas/index.json                    lo que HAY: apps.html solo pinta el botón de
 *                                                      lo que figura aquí (nunca un enlace que dé 404)
 *
 * Uso: node scripts/deploy/preparar-descargas.js [--sin-juego] [--sin-escritorio] [--sin-m4l] [--sin-mando]
 *   Lo que se salta con --sin-… no se borra del índice: si su archivo sigue en web-deploy, sigue listado.
 *   La demo de juego tarda ~10 min (4 renders con Node 22 y ffmpeg): si dist/juego ya existe, se
 *   reutiliza; --rehacer-juego la vuelve a generar. El escritorio compila con cargo (~3-5 min).
 * Después, `npm run deploy:ftp` lo sube con el resto (esto NO sube nada).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repo = path.resolve(__dirname, '..', '..');
const web = path.join(repo, 'web-deploy');
const descargas = path.join(web, 'descargas');
const argumento = (nombre) => process.argv.includes(`--${nombre}`);
// El mismo target que la app de src-tauri: reutiliza lo ya compilado de Tauri (minutos, no media hora).
const CARGO_TARGET_DIR = process.env.CARGO_TARGET_DIR || path.join(repo, 'src-tauri', 'target');

function ejecutar(programa, argumentos, opciones = {}) {
  const resultado = spawnSync(programa, argumentos, { cwd: repo, stdio: 'inherit', ...opciones });
  return resultado.status === 0;
}

if (!fs.existsSync(web)) {
  console.error('No existe web-deploy/: corre antes `npm run deploy:preparar`.');
  process.exit(1);
}
fs.mkdirSync(descargas, { recursive: true });
const hechos = [];
const fallos = [];

// 1. Max for Live: la carpeta sin red, en un zip.
if (!argumento('sin-m4l')) {
  if (ejecutar('node', ['scripts/motor/build-m4l.js'])) {
    const zip = path.join(descargas, 'ravero-composer-max-for-live.zip');
    fs.rmSync(zip, { force: true });
    if (ejecutar('zip', ['-rq', zip, 'Ravero Composer'], { cwd: path.join(repo, 'dist', 'm4l') })) hechos.push('descargas/ravero-composer-max-for-live.zip');
    else fallos.push('zip de Max for Live');
  } else {
    fallos.push('build-m4l');
  }
}

// 2. La demo de juego.
if (!argumento('sin-juego')) {
  const demo = path.join(repo, 'dist', 'juego');
  // Siempre: los niveles ya renderizados se reutilizan (segundos), pero las páginas de sdk/juego se
  // copian de nuevo con sus versiones. Sin esto un cambio en los juegos no llegaba al despliegue.
  if (!ejecutar('node', ['scripts/motor/build-juego.js', ...(argumento('rehacer-juego') ? ['--rehacer'] : [])])) fallos.push('build-juego');
  if (fs.existsSync(path.join(demo, 'musica', 'niveles.json'))) {
    fs.rmSync(path.join(web, 'juego'), { recursive: true, force: true });
    fs.cpSync(demo, path.join(web, 'juego'), { recursive: true });
    hechos.push('juego/index.html');
  }
}

// 3. La app de escritorio: su interfaz sin red y el instalador de Tauri.
if (!argumento('sin-escritorio')) {
  const carpetaApp = path.join(repo, 'escritorio', 'composer');
  const version = JSON.parse(fs.readFileSync(path.join(carpetaApp, 'tauri.conf.json'), 'utf8')).version;
  const listo = ejecutar('node', ['scripts/motor/build-escritorio.js', '--sin-motor'])
    && ejecutar('nice', ['-n', '19', 'cargo', 'tauri', 'build', '--', '-j', '4'], {
      cwd: carpetaApp, env: { ...process.env, CARGO_TARGET_DIR },
    });
  const paquetes = path.join(CARGO_TARGET_DIR, 'release', 'bundle');
  const candidatos = [
    ['deb', `Ravero Composer_${version}_amd64.deb`, 'ravero-composer_amd64.deb'],
    ['appimage', `Ravero Composer_${version}_amd64.AppImage`, 'ravero-composer_amd64.AppImage'],
  ];
  for (const [carpeta, origen, destino] of candidatos) {
    const ruta = path.join(paquetes, carpeta, origen);
    if (fs.existsSync(ruta)) {
      fs.copyFileSync(ruta, path.join(descargas, destino));
      hechos.push(`descargas/${destino}`);
    }
  }
  if (!listo) fallos.push('escritorio (cargo tauri build)');
}

// 4. La app de Android del mando: el APK de release que deja `expo run:android` en el repo hermano
// (o el que diga MANDO_APK). Si no está compilado, no se lista: el QR de la app no aparece.
if (!argumento('sin-mando')) {
  const apk = process.env.MANDO_APK || path.resolve(repo, '..', 'mando-ravero', 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (fs.existsSync(apk)) {
    fs.copyFileSync(apk, path.join(descargas, 'mando-ravero.apk'));
    hechos.push('descargas/mando-ravero.apk');
  } else {
    console.log(`  (sin APK del mando en ${apk}: se deja fuera)`);
  }
}

// El índice: lo que existe DE VERDAD en web-deploy, no lo que se intentó. Lo que ya estaba listado
// y sigue ahí (un paso saltado con --sin-…) se conserva.
let yaListados = [];
try {
  yaListados = JSON.parse(fs.readFileSync(path.join(descargas, 'index.json'), 'utf8')).archivos || [];
} catch (error) {
  yaListados = []; // primera vez, o un índice roto: se rehace con lo de esta pasada
}
const existentes = [...new Set([...yaListados, ...hechos])].filter((relativa) => fs.existsSync(path.join(web, relativa)));
const tamanos = Object.fromEntries(existentes.map((relativa) => [relativa, fs.statSync(path.join(web, relativa)).size]));
fs.writeFileSync(path.join(descargas, 'index.json'), JSON.stringify({ generado: new Date().toISOString(), archivos: existentes, tamanos }, null, 1));
console.log(`\nweb-deploy/: ${existentes.length} preparado(s)`);
for (const relativa of existentes) console.log(`  ✓ ${relativa} (${(tamanos[relativa] / 1048576).toFixed(1)} MB)`);
for (const fallo of fallos) console.log(`  ✗ ${fallo}`);
process.exit(fallos.length ? 1 : 0);

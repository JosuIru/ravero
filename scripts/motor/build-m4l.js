#!/usr/bin/env node
/**
 * RAVERO COMPOSER PARA MAX FOR LIVE, SIN INTERNET (escalón P2).
 *
 * El patch de `scripts/motor/m4l/` cargaba composer.html desde gailu.net: sin red no iba, y era la
 * misma página gratis de la web. Esto arma una carpeta que funciona SIN RED dentro del jweb de Max:
 *
 *   dist/m4l/Ravero Composer/
 *     Ravero Composer.maxpat     el patch, con el jweb leyendo composer.html de su misma carpeta
 *     composer.html              la página del Composer, con rutas relativas
 *     motor/motor-NNN.js         el motor en trozos (los mismos de web-deploy)
 *     archivos-embebidos.js      modelos n-gram, voces de guitarra y manifests de bancos, dentro
 *
 * Por qué embebidos: dentro de Max la página se abre como archivo (file://) y desde ahí Chromium no
 * deja leer otros archivos con fetch. El motor pide por fetch los modelos (sin ellos compone OTRA
 * canción) y los manifests; `archivos-embebidos.js` responde a esas peticiones desde memoria. Los
 * samples NO van: el MIDI no depende de ellos (sin bancos los instrumentos caen a síntesis y la
 * partitura es la misma), y pesan cientos de MB. Lo mide `node scripts/eval/check-composer-sin-red.js`.
 *
 * Uso: node scripts/motor/build-m4l.js        (construye antes el motor web con build-motor --web)
 *      node scripts/motor/build-m4l.js --sin-motor   (usa web-deploy/ tal como está)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repo = path.resolve(__dirname, '..', '..');
const carpetaWeb = path.join(repo, 'web-deploy');
const salida = path.join(repo, 'dist', 'm4l', 'Ravero Composer');

// Lo que el motor pide por fetch al preparar y componer, medido con Chrome el 29-09 (house, celtic,
// techno): modelos, voces de guitarra y manifests de bancos. Todo JSON.
const CARPETAS_EMBEBIDAS = [
  // El de acordes no va: las progresiones están congeladas en chord-ngram-sampler.js y el modelo lleva
  // estadísticas de Chordonomicon, de licencia sin aclarar (PROVENANCE.md).
  { carpeta: 'assets/models', patron: /^(?!chord-ngram-).*\.json$/ },
  { carpeta: 'assets/multisamples', patron: /-manifest\.json$|^[^/]+\.json$/ },
];
const ARCHIVOS_EMBEBIDOS_SUELTOS = ['assets/training/guitar-voicings.json'];

if (!process.argv.includes('--sin-motor')) {
  const construccion = spawnSync('node', ['scripts/motor/build-motor.js', '--concatenar', '--web'], { cwd: repo, stdio: 'inherit' });
  if (construccion.status !== 0) process.exit(construccion.status || 1);
}
const paginaWeb = path.join(carpetaWeb, 'composer.html');
if (!fs.existsSync(paginaWeb)) {
  console.error('Falta web-deploy/composer.html: corre sin --sin-motor.');
  process.exit(1);
}

fs.rmSync(salida, { recursive: true, force: true });
fs.mkdirSync(path.join(salida, 'motor'), { recursive: true });

for (const nombre of fs.readdirSync(path.join(carpetaWeb, 'motor'))) {
  if (/^motor-\d+\.js$/.test(nombre)) fs.copyFileSync(path.join(carpetaWeb, 'motor', nombre), path.join(salida, 'motor', nombre));
}

const embebidos = {};
for (const { carpeta, patron } of CARPETAS_EMBEBIDAS) {
  for (const nombre of fs.readdirSync(path.join(repo, carpeta))) {
    if (patron.test(nombre)) embebidos[`${carpeta}/${nombre}`] = fs.readFileSync(path.join(repo, carpeta, nombre), 'utf8');
  }
}
for (const ruta of ARCHIVOS_EMBEBIDOS_SUELTOS) embebidos[ruta] = fs.readFileSync(path.join(repo, ruta), 'utf8');

// La respuesta desde memoria se busca por el FINAL de la ruta pedida: la página puede pedir
// «assets/models/x.json», «./assets/…» o una URL absoluta file:///…/assets/…, según quién llame.
const envoltorioDeFetch = `/* ARCHIVOS EMBEBIDOS — generado por scripts/motor/build-m4l.js, NO editar */
(function () {
  'use strict';
  const archivos = ${JSON.stringify(embebidos)};
  const rutas = Object.keys(archivos);
  const fetchOriginal = window.fetch ? window.fetch.bind(window) : null;
  function rutaEmbebida(pedida) {
    const texto = String(pedida && pedida.url ? pedida.url : pedida).split('?')[0].split('#')[0];
    return rutas.find((ruta) => texto === ruta || texto.endsWith('/' + ruta)) || null;
  }
  window.fetch = function fetchConArchivosEmbebidos(pedida, opciones) {
    const ruta = rutaEmbebida(pedida);
    if (ruta) return Promise.resolve(new Response(archivos[ruta], { status: 200, headers: { 'Content-Type': 'application/json' } }));
    if (!fetchOriginal) return Promise.reject(new TypeError('sin red'));
    return fetchOriginal(pedida, opciones);
  };
  window.__RAVERO_SIN_RED__ = { archivos: rutas.length };
})();
`;
fs.writeFileSync(path.join(salida, 'archivos-embebidos.js'), envoltorioDeFetch);

// La página web con las rutas de los trozos sin «?v=» (en file:// sobra) y los archivos embebidos
// ANTES del motor: el motor pide los modelos en cuanto carga.
let pagina = fs.readFileSync(paginaWeb, 'utf8').replace(/(src="motor\/motor-\d+\.js)\?v=\d+"/g, '$1"');
const primerTrozo = pagina.search(/<script src="motor\/motor-/);
if (primerTrozo < 0) {
  console.error('composer.html no carga los trozos del motor: ¿cambió build-motor.js --web?');
  process.exit(1);
}
pagina = `${pagina.slice(0, primerTrozo)}<script src="archivos-embebidos.js"></script>\n${pagina.slice(primerTrozo)}`;
fs.writeFileSync(path.join(salida, 'composer.html'), pagina);

// El patch: el jweb ya no apunta a gailu.net; al cargar lee composer.html de su propia carpeta.
const patch = JSON.parse(fs.readFileSync(path.join(repo, 'scripts', 'motor', 'm4l', 'Ravero Composer.maxpat'), 'utf8'));
const cajas = patch.patcher.boxes;
const cajaWeb = cajas.find((caja) => /^jweb\b/.test(caja.box.text || ''));
if (!cajaWeb) {
  console.error('El patch no tiene jweb: ¿cambió scripts/motor/m4l/Ravero Composer.maxpat?');
  process.exit(1);
}
cajaWeb.box.text = 'jweb';
const [izquierda, arriba] = cajaWeb.box.patching_rect;
cajas.push(
  { box: { id: 'obj-carga', maxclass: 'newobj', text: 'loadbang', numinlets: 1, numoutlets: 1, outlettype: ['bang'], patching_rect: [izquierda, arriba - 60, 60, 22] } },
  { box: { id: 'obj-leer', maxclass: 'message', text: 'read composer.html', numinlets: 2, numoutlets: 1, outlettype: [''], patching_rect: [izquierda, arriba - 32, 120, 22] } },
);
patch.patcher.lines.push(
  { patchline: { source: ['obj-carga', 0], destination: ['obj-leer', 0] } },
  { patchline: { source: ['obj-leer', 0], destination: [cajaWeb.box.id, 0] } },
);
fs.writeFileSync(path.join(salida, 'Ravero Composer.maxpat'), JSON.stringify(patch, null, 1));

// La licencia y los créditos viajan con el dispositivo: la AGPL y las fuentes CC BY de los modelos embebidos
// piden que quien lo recibe los tenga, y aquí no hay web al lado que los sirva.
for (const avisoLegal of ['LICENSE', 'NOTICE.md', 'THIRD_PARTY_NOTICES.md']) {
  fs.copyFileSync(path.join(repo, avisoLegal), path.join(salida, avisoLegal));
}

const bytes = fs.readdirSync(path.join(salida, 'motor')).reduce((suma, nombre) => suma + fs.statSync(path.join(salida, 'motor', nombre)).size, 0)
  + fs.statSync(path.join(salida, 'archivos-embebidos.js')).size;
console.log(`dist/m4l/Ravero Composer/ — ${Object.keys(embebidos).length} archivos embebidos, ${(bytes / 1048576).toFixed(1)} MB en total`);

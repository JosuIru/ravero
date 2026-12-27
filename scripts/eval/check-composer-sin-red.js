#!/usr/bin/env node
/**
 * VARA DEL COMPOSER SIN RED (Max for Live, escalón P2): ¿la carpeta que arma build-m4l.js compone
 * la MISMA canción abierta como archivo y sin internet que el Composer servido con red?
 *
 * Por qué existe: dentro de Max el jweb abre composer.html como archivo (file://) y el dispositivo se
 * vende para usarlo sin conexión. Si algo que el motor pide por fetch no está embebido, compone
 * OTRA canción en silencio (sin los modelos n-gram, por ejemplo) o no compone. Esta vara lo hace
 * como el jweb: file:// y TODA petición http(s) cortada.
 *
 * Uso:
 *   node scripts/eval/check-composer-sin-red.js                  # construye y mide house:3 y celtic:5
 *   node scripts/eval/check-composer-sin-red.js --sin-build --casos=techno:3,flamenco:5 --compases=16
 *
 * Sale con 1 si alguna canción difiere o no llega. Tarda ~2 min.
 */
'use strict';
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const puppeteer = require('puppeteer-core');
const { esperar, componerComoElUsuario, describir, mismaCancion } = require('../lib/composer-en-chrome.js');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const PUERTO = 8195;

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
const CASOS = valorDeArgumento('casos', 'house:3,celtic:5').split(',').map((texto) => {
  const [genero, semilla] = texto.split(':');
  return { genero, semilla: Number(semilla) };
});
const COMPASES = Number(valorDeArgumento('compases', '16'));
// Componer sin red no puede esperar a samples que no van a llegar: el 29-09 preparar esperaba 60 s
// por ellos en cada canción. Con la espera quitada, house a 16 compases compone en pocos segundos.
const SEGUNDOS_MAXIMOS_SIN_RED = Number(valorDeArgumento('segundos-max', '30'));

async function abrirComposer(navegador, direccion, { sinRed }) {
  const pagina = await navegador.newPage();
  const cortadas = [];
  if (sinRed) {
    await pagina.setRequestInterception(true);
    pagina.on('request', (peticion) => {
      if (/^https?:/i.test(peticion.url())) {
        cortadas.push(peticion.url());
        peticion.abort();
      } else {
        peticion.continue();
      }
    });
  }
  await pagina.goto(direccion, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await pagina.waitForFunction(() => window.ComposerUI && window.Motor, { timeout: 180000 });
  return { pagina, cortadas };
}

(async () => {
  if (!process.argv.includes('--sin-build')) {
    const construccion = spawnSync('node', ['scripts/motor/build-m4l.js'], { cwd: repo, stdio: 'ignore' });
    if (construccion.status !== 0) throw new Error('scripts/motor/build-m4l.js falló');
  }
  const servidor = spawn('python3', ['scripts/dev-server.py', String(PUERTO), repo], { cwd: repo, stdio: 'ignore' });
  const fallos = [];
  let navegador = null;
  try {
    await esperar(1500);
    navegador = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'new',
      args: ['--no-sandbox', '--mute-audio'],
      protocolTimeout: 30 * 60 * 1000,
    });
    const direccionSinRed = `file://${path.join(repo, 'dist', 'm4l', 'Ravero Composer', 'composer.html')}`;
    // Referencia: el Composer de dist/motor, servido desde la raíz con los assets reales (el mismo que
    // check-semilla-composer.js compara con Node).
    const direccionConRed = `http://localhost:${PUERTO}/dist/motor/composer.html`;
    for (const caso of CASOS) {
      // Una pestaña por canción en los dos lados: se compara la PRIMERA canción de cada página.
      const conRed = await abrirComposer(navegador, direccionConRed, { sinRed: false });
      const cancionConRed = await componerComoElUsuario(conRed.pagina, caso, COMPASES);
      await conRed.pagina.close();
      const sinRed = await abrirComposer(navegador, direccionSinRed, { sinRed: true });
      const embebidos = await sinRed.pagina.evaluate(() => window.__RAVERO_SIN_RED__ && window.__RAVERO_SIN_RED__.archivos);
      const inicio = Date.now();
      const cancionSinRed = await componerComoElUsuario(sinRed.pagina, caso, COMPASES);
      const segundosSinRed = (Date.now() - inicio) / 1000;
      await sinRed.pagina.close();
      console.log(`  con red  ${describir(caso, cancionConRed)}`);
      console.log(`  sin red  ${describir(caso, cancionSinRed)}  (${embebidos} archivos embebidos, ${sinRed.cortadas.length} peticiones cortadas, ${segundosSinRed.toFixed(1)} s)`);
      if (segundosSinRed > SEGUNDOS_MAXIMOS_SIN_RED) fallos.push(`${caso.genero}:${caso.semilla} sin red tarda ${segundosSinRed.toFixed(0)} s (tope ${SEGUNDOS_MAXIMOS_SIN_RED}): ¿espera a samples que no llegarán?`);
      if (!embebidos) fallos.push('la página sin red no cargó archivos-embebidos.js');
      if (!mismaCancion(cancionConRed, cancionSinRed)) fallos.push(`${caso.genero}:${caso.semilla} sin red da otra canción (${cancionConRed.huella} vs ${cancionSinRed.huella})`);
    }
  } finally {
    if (navegador) await navegador.close();
    servidor.kill();
  }
  if (fallos.length) {
    console.log(`✗ COMPOSER SIN RED: ${fallos.join(' · ')}`);
    process.exit(1);
  }
  console.log('✓ El Composer sin red compone lo mismo que con red.');
})().catch((error) => {
  console.error(error && error.stack || error);
  process.exit(1);
});

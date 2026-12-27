#!/usr/bin/env node
/**
 * VARA DE LA PROMESA DE COMPOSER: «misma semilla + género + cara + compases = misma canción».
 *
 * Pregunta: si un usuario compone A, luego B y luego A otra vez en la MISMA pestaña de
 * Ravero Composer, ¿la segunda A es la primera? ¿Y la primera canción del navegador es la que
 * da Node para esa semilla?
 *
 * Por qué existe (medido el 2026-09-29): el motor arrastra estado entre canciones (transición de
 * género a medias, receta, barajas, gestor de variación, caché de ruido…). En la misma página,
 * celtic compuesto tras house salía con la cara y el tempo de house, y house tras house daba otra
 * canción. Composer ahora compone cada canción en una página recién cargada; esta vara lo vigila
 * haciendo lo que hace el usuario: rellenar el formulario y pulsar Componer.
 * Y la caché de ruido gastaba el azar de la canción a razón de 2 s × sampleRate tiradas: Node
 * (44,1 kHz) y Chrome (48 kHz) daban canciones distintas a 64 compases. La segunda comprobación
 * lo vigila.
 *
 * Uso:
 *   node scripts/eval/check-semilla-composer.js                 # construye el motor y mide
 *   node scripts/eval/check-semilla-composer.js --sin-build     # usa dist/motor tal como está
 *   node scripts/eval/check-semilla-composer.js --sin-node      # solo la secuencia A-B-A
 *   node scripts/eval/check-semilla-composer.js --a=techno:3 --b=flamenco:5 --compases=16
 *
 * Sale con 1 si alguna comparación falla. Tarda ~1-2 min (un Chrome y un Node, uno detrás de otro).
 */
'use strict';
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const PUERTO = 8193;

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
function peticionDe(texto) {
  const [genero, semilla] = texto.split(':');
  return { genero, semilla: Number(semilla) };
}
const PETICION_A = peticionDe(valorDeArgumento('a', 'house:3'));
const PETICION_B = peticionDe(valorDeArgumento('b', 'celtic:5'));
const COMPASES = Number(valorDeArgumento('compases', '16'));
// A 64 compases house pasa por su primer riser (compás 48): es donde la caché de ruido se llena.
const COMPASES_CONTRA_NODE = Number(valorDeArgumento('compases-node', '64'));
const SIN_BUILD = process.argv.includes('--sin-build');
const SIN_NODE = process.argv.includes('--sin-node');

const { esperar, componerComoElUsuario, describir, mismaCancion } = require('../lib/composer-en-chrome.js');

(async () => {
  if (!SIN_BUILD) {
    const construccion = spawnSync('node', ['scripts/motor/build-motor.js', '--concatenar'], { cwd: repo, stdio: 'ignore' });
    if (construccion.status !== 0) throw new Error('npm run motor:build falló');
  }
  const servidor = spawn('python3', ['scripts/dev-server.py', String(PUERTO), repo], { cwd: repo, stdio: 'ignore' });
  const fallos = [];
  let navegador = null;
  try {
    await esperar(1500);
    navegador = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'new',
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--incognito'],
      protocolTimeout: 30 * 60 * 1000,
    });
    const direccion = `http://localhost:${PUERTO}/dist/motor/composer.html`;

    // 1. A, B y A en la MISMA pestaña, como un usuario.
    const pestana = await navegador.newPage();
    await pestana.goto(direccion, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await pestana.waitForFunction(() => window.ComposerUI && window.Motor, { timeout: 180000 });
    const primeraA = await componerComoElUsuario(pestana, PETICION_A, COMPASES);
    const cancionB = await componerComoElUsuario(pestana, PETICION_B, COMPASES);
    const segundaA = await componerComoElUsuario(pestana, PETICION_A, COMPASES);
    console.log(`  1ª   ${describir(PETICION_A, primeraA)}`);
    console.log(`  2ª   ${describir(PETICION_B, cancionB)}`);
    console.log(`  3ª   ${describir(PETICION_A, segundaA)}`);
    if (!mismaCancion(primeraA, segundaA)) fallos.push(`A tras B no es A (${primeraA.huella} vs ${segundaA.huella})`);

    // B en una pestaña nueva: la B de la secuencia no puede llevar nada de A (ni cara ni tempo).
    const pestanaLimpia = await navegador.newPage();
    await pestanaLimpia.goto(direccion, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await pestanaLimpia.waitForFunction(() => window.ComposerUI && window.Motor, { timeout: 180000 });
    const cancionBLimpia = await componerComoElUsuario(pestanaLimpia, PETICION_B, COMPASES);
    console.log(`  B limpia ${describir(PETICION_B, cancionBLimpia)}`);
    if (!mismaCancion(cancionB, cancionBLimpia)) fallos.push(`B tras A no es B limpia (${cancionB.huella} vs ${cancionBLimpia.huella})`);

    // 2. La primera canción del navegador frente a Node, pasado el primer riser.
    if (!SIN_NODE) {
      const pestanaLarga = await navegador.newPage();
      // COMO UN USUARIO, NO COMO UNA SONDA (12-07). Desde el 10-03 el motor deja el contador de canción a 0 si el navegador
      // es una sonda (navigator.webdriver) y, si no, lo sortea con el azar ya sembrado: Node y el Chrome de un usuario dan la
      // misma canción, pero el Chrome de ESTA prueba daba otra (otra cara y otro tempo) y la vara llevaba en rojo desde
      // entonces sin que la promesa estuviera rota. Aquí la pestaña se presenta como la de un usuario.
      await pestanaLarga.evaluateOnNewDocument(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
      await pestanaLarga.goto(direccion, { waitUntil: 'domcontentloaded', timeout: 180000 });
      await pestanaLarga.waitForFunction(() => window.ComposerUI && window.Motor, { timeout: 180000 });
      const enChrome = await componerComoElUsuario(pestanaLarga, PETICION_A, COMPASES_CONTRA_NODE);
      await navegador.close();
      navegador = null;
      const { componerPiezas } = require('../motor/node/taller.js');
      const [{ cancion }] = await componerPiezas([{ ...PETICION_A, compases: COMPASES_CONTRA_NODE }], { paralelo: 1 });
      const enNode = { huella: cancion.huella.hash, notas: cancion.huella.notas, cara: cancion.cara, tempo: cancion.tempo };
      console.log(`  Chrome ${COMPASES_CONTRA_NODE} c. ${describir(PETICION_A, enChrome)}`);
      console.log(`  Node   ${COMPASES_CONTRA_NODE} c. ${describir(PETICION_A, enNode)}`);
      if (!mismaCancion(enChrome, enNode)) fallos.push(`Chrome y Node difieren a ${COMPASES_CONTRA_NODE} compases (${enChrome.huella} vs ${enNode.huella})`);
    }
  } finally {
    if (navegador) await navegador.close();
    servidor.kill();
  }
  if (fallos.length) {
    console.log(`✗ PROMESA ROTA: ${fallos.join(' · ')}`);
    process.exit(1);
  }
  console.log('✓ Misma semilla, misma canción: A-B-A en la misma pestaña y Chrome = Node.');
})().catch((error) => {
  console.error(error && error.stack || error);
  process.exit(1);
});

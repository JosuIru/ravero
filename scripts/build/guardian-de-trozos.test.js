'use strict';
// ¿Se repara sola la página publicada cuando un trozo de código falta, llega cortado o es de otra versión? Chrome de verdad
// con caché activa y el mismo «immutable» del .htaccess: sin la caché, el fallo que lo motivó no se reproduce.
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const puppeteer = require('puppeteer-core');
const { firmarTrozo, scriptDelGuardian } = require('./guardian-de-trozos');

const CODIGOS = { 'bundle-000.js': 'window.uno = 1;', 'bundle-001.js': 'window.dos = (function () { return 2; })();' };

function version(sello, codigos = CODIGOS) {
  const firmas = {}; const archivos = {};
  for (const [nombre, codigo] of Object.entries(codigos)) {
    const trozo = firmarTrozo(nombre, codigo);
    firmas[nombre] = trozo.firma; archivos[nombre] = trozo.codigo;
  }
  const etiquetas = Object.keys(codigos).map((nombre) => `<script defer src="${nombre}?v=${sello}"></script>`).join('');
  return { archivos, html: `<!doctype html><body>${scriptDelGuardian(firmas, sello, [0, 100, 200, 300])}${etiquetas}</body>` };
}

/** `servir(nombre, vez)` devuelve { estado, cuerpo }; `vez` cuenta las peticiones de ese archivo desde 1. */
async function visitar(navegador, servir, hasta) {
  const veces = {};
  const servidor = http.createServer((peticion, respuesta) => {
    const nombre = peticion.url.split('?')[0].slice(1) || 'index.html';
    veces[nombre] = (veces[nombre] || 0) + 1;
    const { estado = 200, cuerpo = '' } = servir(nombre, veces[nombre]);
    const esJs = nombre.endsWith('.js');
    respuesta.writeHead(estado, { 'Content-Type': esJs ? 'text/javascript' : 'text/html', 'Cache-Control': esJs ? 'public, max-age=31536000, immutable' : 'no-cache' });
    respuesta.end(cuerpo);
  });
  await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
  const contexto = await navegador.createBrowserContext();
  try {
    const pagina = await contexto.newPage();
    await pagina.goto(`http://127.0.0.1:${servidor.address().port}/`);
    const limite = Date.now() + 8000;
    let estado;
    do {
      await new Promise((seguir) => setTimeout(seguir, 100));
      estado = await pagina.evaluate(() => ({ uno: window.uno, dos: window.dos, aviso: document.getElementById('avisoDeCarga')?.textContent || '' })).catch(() => ({}));   // recargando
    } while (!hasta(estado) && Date.now() < limite);
    await new Promise((seguir) => setTimeout(seguir, 400));   // que no siga recargando por detrás
    return { ...estado, cargas: veces['index.html'], veces };
  } finally {
    await contexto.close();
    servidor.close();
  }
}

const buena = version('1');
const sirveBien = (nombre) => (nombre === 'index.html' ? { cuerpo: buena.html } : buena.archivos[nombre] ? { cuerpo: buena.archivos[nombre] } : { estado: 404 });
const enteraYSinAviso = (estado) => estado.uno === 1 && estado.dos === 2 && !estado.aviso;

test('guardián de trozos en Chrome', async (contextoDePrueba) => {
  const navegador = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--mute-audio'] });
  try {
    await contextoDePrueba.test('todo bien: una sola carga y sin aviso', async () => {
      const visita = await visitar(navegador, sirveBien, enteraYSinAviso);
      assert.ok(enteraYSinAviso(visita)); assert.strictEqual(visita.cargas, 1);
    });
    for (const [caso, roto] of [
      ['cortado a la mitad', { cuerpo: buena.archivos['bundle-001.js'].slice(0, 30) }],
      ['ausente', { estado: 404 }],
      ['de la versión anterior', { cuerpo: version('0', { 'bundle-001.js': 'window.dos = "vieja";' }).archivos['bundle-001.js'] }],
      ['con el 202 en HTML del hosting', { estado: 202, cuerpo: '<html></html>' }],
    ]) {
      await contextoDePrueba.test(`trozo ${caso} las dos primeras veces: se repara solo`, async () => {
        const visita = await visitar(navegador, (nombre, vez) => (nombre === 'bundle-001.js' && vez <= 2 ? roto : sirveBien(nombre)), enteraYSinAviso);
        assert.ok(enteraYSinAviso(visita), JSON.stringify(visita));
      });
    }
    await contextoDePrueba.test('página vieja con trozos nuevos: pasa a la página nueva', async () => {
      const nueva = version('2', { ...CODIGOS, 'bundle-001.js': 'window.dos = 2; window.nueva = true;' });
      const visita = await visitar(navegador, (nombre, vez) => (nombre === 'index.html' ? { cuerpo: vez === 1 ? buena.html : nueva.html }
        : nueva.archivos[nombre] ? { cuerpo: nueva.archivos[nombre] } : { estado: 404 }), enteraYSinAviso);
      assert.ok(enteraYSinAviso(visita), JSON.stringify(visita));
    });
    await contextoDePrueba.test('si no llega nunca, lo dice y no se queda recargando', async () => {
      const visita = await visitar(navegador, (nombre) => (nombre === 'bundle-001.js' ? { estado: 404 } : sirveBien(nombre)), (estado) => /prueba en un minuto/.test(estado.aviso || ''));
      assert.match(visita.aviso, /prueba en un minuto/); assert.ok(visita.cargas <= 6, `cargas ${visita.cargas}`);
    });
    await contextoDePrueba.test('trozo entero que falla al ejecutarse: ni bucle ni pantalla tapada', async () => {
      const conError = version('3', { ...CODIGOS, 'bundle-001.js': 'window.dos = 2; noExiste();' });
      const visita = await visitar(navegador, (nombre) => (nombre === 'index.html' ? { cuerpo: conError.html } : conError.archivos[nombre] ? { cuerpo: conError.archivos[nombre] } : { estado: 404 }),
        () => false);
      assert.strictEqual(visita.aviso, ''); assert.ok(visita.cargas <= 6, `cargas ${visita.cargas}`);
    });
  } finally { await navegador.close(); }
});

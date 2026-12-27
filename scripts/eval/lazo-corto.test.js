'use strict';
/**
 * ¿Los ecos cortos suenan igual con bloques de 256 que con los de 128 de siempre? (2026-12-23)
 *
 * Renderiza cada eco con los nodos nativos a 128 (lo que se oía) y con LazoCorto a 256, resta y mide lo que queda. El
 * control es el mismo eco nativo a 256: ese sí cambia, y si la prueba no lo viera no valdría para nada.
 *   node --test scripts/eval/lazo-corto.test.js
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer-core');
const CODIGO = fs.readFileSync(path.join(__dirname, '../../src/audio/lazo-corto.js'), 'utf8');

const polo = (hz) => Math.exp(-2 * Math.PI * hz / 48000);
const ECOS = {
  'peine de industrial': { segundos: 1 / 130, realimentacion: 0.88, b: [1 - polo(3200)], a: [1, -polo(3200)], toma: 'retardo' },
  'canto agudo de industrial': { segundos: 1 / 830, realimentacion: 0.985, b: [1 - polo(2400)], a: [1, -polo(2400)], toma: 'filtro' },
  'cuerda del mando': { segundos: 1 / 110, realimentacion: 0.97, b: [0.5, 0.5], a: [1], toma: 'filtro' },
  'flanger de pista, moviéndose': { segundos: 0.0035, realimentacion: 0.35, toma: 'retardo', vaiven: 0.002 },
};

test('ecos cortos con bloque de 256 frente a 128', async (contexto) => {
  const servidor = http.createServer((_peticion, respuesta) => { respuesta.setHeader('Content-Type', 'text/html'); respuesta.end('<p>'); });
  await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
  const navegador = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--mute-audio'] });
  try {
    const pagina = await navegador.newPage();
    await pagina.goto(`http://127.0.0.1:${servidor.address().port}/`);
    await pagina.evaluate(CODIGO);
    for (const [nombre, eco] of Object.entries(ECOS)) {
      await contexto.test(nombre, async () => {
        const medida = await pagina.evaluate(async (pedido) => {
          const render = async (bloque, conWorklet) => {
            const offline = new OfflineAudioContext({ numberOfChannels: 2, length: 48000, sampleRate: 48000, renderSizeHint: bloque });
            if (conWorklet && !(await window.LazoCorto.preparar(offline))) throw new Error('el worklet no cargó');
            const golpe = offline.createBuffer(2, 2400, 48000);
            for (let canal = 0; canal < 2; canal += 1) { let azar = 7 + canal; const datos = golpe.getChannelData(canal); for (let i = 0; i < 2400; i += 1) { azar = (azar * 16807) % 2147483647; datos[i] = (azar / 1073741823 - 1) * 0.3; } }
            const fuente = offline.createBufferSource(); fuente.buffer = golpe;
            const entrada = offline.createGain(); fuente.connect(entrada);
            const lazo = window.LazoCorto.crear(offline, pedido);
            if (pedido.vaiven) { const lfo = offline.createOscillator(); lfo.frequency.value = 2; const hondura = offline.createGain(); hondura.gain.value = pedido.vaiven; lfo.connect(hondura); hondura.connect(lazo.delayTime); lfo.start(); }
            entrada.connect(lazo.entrada); lazo.salida.connect(offline.destination); fuente.start(0.1);
            return (await offline.startRendering()).getChannelData(0);
          };
          const eficaz = (datos) => Math.sqrt(datos.reduce((suma, valor) => suma + valor * valor, 0) / datos.length);
          const deSiempre = await render(128, false);
          const resta = (otro) => 20 * Math.log10(eficaz(deSiempre.map((valor, i) => valor - otro[i])) / eficaz(deSiempre) + 1e-12);
          return { worklet: resta(await render(256, true)), nativoA256: resta(await render(256, false)), nivel: eficaz(deSiempre) };
        }, eco);
        contexto.diagnostic(`${nombre}: worklet ${medida.worklet.toFixed(0)} dB · nativo a 256 ${medida.nativoA256.toFixed(0)} dB`);
        assert.ok(medida.nivel > 1e-3, 'no suena');
        assert.ok(medida.worklet < -60, `la diferencia queda a ${medida.worklet.toFixed(1)} dB`);
        assert.ok(medida.nativoA256 > -20, 'el control no nota el cambio: la prueba no mide nada');
      });
    }
  } finally { await navegador.close(); servidor.close(); }
});

// Captura del hub para la landing (assets/brand/captura-hub.png). Uso: NODE_PATH=$PWD/node_modules node scripts/build/captura-hub.js
// No correr mientras se escucha en directo: levanta un Chrome headless.
const puppeteer = require('puppeteer-core');
const { spawn } = require('child_process');
const path = require('path');
const RAIZ = process.cwd(); const PUERTO = 8177;
(async () => {
  const srv = spawn('python3', ['scripts/dev-server.py', String(PUERTO)], { cwd: RAIZ, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 2500));
  const navegador = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'] });
  try {
    const pagina = await navegador.newPage();
    await pagina.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1.5 });
    await pagina.goto(`http://127.0.0.1:${PUERTO}/index.html`, { waitUntil: 'networkidle2', timeout: 90000 });
    await new Promise(r => setTimeout(r, 4000));
    const info = await pagina.evaluate(() => ({ titulo: document.title, sencillo: !!document.querySelector('#simple-mode, .simple-mode, [data-simple-mode]'), textos: [...document.querySelectorAll('button')].map(b => b.textContent.trim()).filter(Boolean).slice(0, 12) }));
    console.log(JSON.stringify(info));
    await pagina.screenshot({ path: path.join(RAIZ, 'assets/brand/captura-hub.png'), type: 'png' });
    console.log('captura guardada');
  } finally { await navegador.close(); srv.kill(); }
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });

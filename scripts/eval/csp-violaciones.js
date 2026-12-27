#!/usr/bin/env node
/**
 * CSP · ¿QUÉ ROMPERÍA LA ESTRICTA? — las páginas de web-deploy con su cabecera report-only (2026-10-19)
 * ================================================================================================
 * PLAN-DIEZ F9.9. El build escribe en web-deploy/.htaccess una Content-Security-Policy-Report-Only que no
 * bloquea nada. Esta vara sirve web-deploy CON esa misma cabecera (la lee del .htaccess: mide lo que se
 * sube, no una copia), abre cada página en Chrome, la deja cargar y recoge los `securitypolicyviolation`:
 * cada uno es algo que la CSP estricta cortaría. Agrupa por directiva y origen, que es la lista de trabajo
 * para pasar a estricta (scripts en línea → archivos o hashes, manejadores on* → addEventListener).
 * OJO: un manejador on* solo viola al DISPARARSE (Chrome lo compila al usarlo), y aquí no se hace clic: los
 * 37 de index.html y los ~130 que la interfaz genera con innerHTML no salen. Cuéntalos con grep (10-19: 167).
 *
 * Uso:
 *   npm run deploy:preparar && npm run eval:csp
 *   node scripts/eval/csp-violaciones.js --paginas=index.html,radio.html --segundos=12
 * Síntomas: «CSP», «pasar a estricta», «qué bloquearía la política de seguridad», cabeceras de seguridad.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const DESPLIEGUE = path.join(RAIZ, 'web-deploy');
const puppeteer = require(path.join(RAIZ, 'node_modules', 'puppeteer-core'));
const argumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((arg) => arg.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const PAGINAS_POR_DEFECTO = 'index.html,radio.html,hilo-musical.html,escucha.html,landing.html,legal.html,monitor.html,tu-cancion.html';
const paginas = String(argumento('paginas', PAGINAS_POR_DEFECTO)).split(',').filter(Boolean);
const segundos = Number(argumento('segundos', 8));

const htaccess = fs.existsSync(path.join(DESPLIEGUE, '.htaccess')) ? fs.readFileSync(path.join(DESPLIEGUE, '.htaccess'), 'utf8') : '';
const cabecera = (htaccess.match(/Header set Content-Security-Policy-Report-Only "([^"]+)"/) || [])[1];
if (!cabecera) { console.error('✗ web-deploy/.htaccess no lleva Content-Security-Policy-Report-Only: npm run build:web'); process.exit(1); }

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let relativa = decodeURIComponent(peticion.url.split('?')[0]);
      if (relativa === '/') relativa = '/index.html';
      const archivo = path.join(DESPLIEGUE, relativa);
      if (!archivo.startsWith(DESPLIEGUE) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { respuesta.writeHead(404); respuesta.end(); return; }
      const extension = path.extname(archivo);
      const cabeceras = { 'Content-Type': MIME[extension] || 'application/octet-stream', 'Cache-Control': 'no-store' };
      if (extension === '.html') cabeceras['Content-Security-Policy-Report-Only'] = cabecera;
      respuesta.writeHead(200, cabeceras);
      fs.createReadStream(archivo).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  const navegador = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  const total = {};
  console.log(`CSP report-only · ${paginas.length} páginas · ${segundos} s cada una`);
  try {
    for (const pagina of paginas) {
      const pestana = await navegador.newPage();
      await pestana.evaluateOnNewDocument(() => {
        window.__violacionesCsp = [];
        document.addEventListener('securitypolicyviolation', (evento) => {
          window.__violacionesCsp.push({ directiva: evento.effectiveDirective, bloqueado: evento.blockedURI, muestra: (evento.sample || '').slice(0, 60), linea: evento.lineNumber });
        });
      });
      try {
        await pestana.goto(`http://127.0.0.1:${puerto}/${pagina}`, { waitUntil: 'networkidle2', timeout: 60000 });
      } catch (error) { console.log(`  ${pagina}: no cargó (${error.message.slice(0, 60)})`); await pestana.close(); continue; }
      await new Promise((resolve) => setTimeout(resolve, segundos * 1000));
      const violaciones = await pestana.evaluate(() => window.__violacionesCsp || []);
      await pestana.close();
      const porClave = {};
      for (const violacion of violaciones) {
        const origen = /^https?:/.test(violacion.bloqueado) ? new URL(violacion.bloqueado).origin : violacion.bloqueado;
        const clave = `${violacion.directiva} ← ${origen}`;
        porClave[clave] = porClave[clave] || { veces: 0, muestra: violacion.muestra };
        porClave[clave].veces += 1;
        total[clave] = (total[clave] || 0) + 1;
      }
      const lista = Object.entries(porClave).sort((a, b) => b[1].veces - a[1].veces);
      console.log(`  ${pagina.padEnd(22)} ${violaciones.length ? violaciones.length + ' violaciones' : '0 ✓'}`);
      for (const [clave, datos] of lista) console.log(`      ${String(datos.veces).padStart(3)} × ${clave}${datos.muestra ? '  «' + datos.muestra + '»' : ''}`);
    }
  } finally {
    await navegador.close();
    servidor.close();
  }
  const resumen = Object.entries(total).sort((a, b) => b[1] - a[1]);
  console.log(resumen.length ? `\nPara pasar a estricta, en total:\n${resumen.map(([clave, veces]) => `  ${String(veces).padStart(4)} × ${clave}`).join('\n')}` : '\n✓ Ninguna violación: la política ya podría ser estricta.');
})();

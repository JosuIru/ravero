#!/usr/bin/env node
/**
 * GUARDIÁN: EL BOUNCE POR PISTA TIENE QUE SONAR, Y TIENE QUE AISLAR.
 *
 * Origen (auditoría 2026-08-17): `bounceTrack` montaba su propio OfflineAudioContext y
 * llamaba a `renderClipToOfflineContext`, que solo sabe COLOCAR clips de audio grabado.
 * Los clips MIDI/patrón —es decir, casi todo— no se sintetizaban: el WAV salía MUDO y la
 * app anunciaba "Pista exportada" con un toast verde. Un test de "¿se descargó un
 * archivo?" o "¿no lanzó excepción?" habría pasado en verde todo ese tiempo.
 *
 * Por eso este guardián MIDE SEÑAL sobre la ruta real (`exportarCancionOffline`, que monta
 * el motor entero sobre el contexto offline) y comprueba tres cosas:
 *
 *   1. Con `soloPista`, el render SUENA (rms por encima del suelo de silencio).
 *   2. AÍSLA: el bounce de una pista tiene MENOS energía que la mezcla completa. Es el
 *      control positivo del aislamiento — sin él, el test pasaría igual si `soloPista`
 *      se ignorara por completo y siempre se exportara la mezcla.
 *   3. RESTAURA los mutes: tras exportar, ninguna pista queda silenciada por el proceso.
 *      Es el fallo que convertiría un bounce en "se me ha quedado el mezclador mudo".
 *
 * Uso: node scripts/validate/bounce-por-pista-suena.js
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };

function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const fichero = path.join(RAIZ, rel);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(res);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

// Se ejecuta DENTRO del navegador, contra la app real.
async function medirEnLaPagina() {
  if (typeof window.exportarCancionOffline !== 'function') {
    return { error: 'exportarCancionOffline no está expuesta en window' };
  }
  // Género fijo y corto: lo que se valida es la MECÁNICA del bounce, no el género.
  const COMUNES = { segundos: 8, genero: 'techno', stems: false, download: false, restaurarDirecto: false };

  // LÍNEA BASE de mutes ANTES de tocar nada: sin ella, el test confundiría una pista que
  // ya estaba muteada de fábrica (theremin/sawblade suelen estarlo cuando no se usan) con
  // una que el export dejó muda. El fallo que importa es el mute NUEVO.
  const muteadasAntes = new Set(Object.keys((window.state || {}).channels || {})
    .filter((pista) => (window.state.channels[pista] || {}).muted === true));

  const mezclaCompleta = await window.exportarCancionOffline({ ...COMUNES });
  if (mezclaCompleta && mezclaCompleta.error) return { error: 'mezcla completa: ' + mezclaCompleta.error };

  // Pista a aislar: una percusiva, que suena en cualquier electrónico.
  const unaPista = await window.exportarCancionOffline({ ...COMUNES, soloPista: 'kick' });
  if (unaPista && unaPista.error) return { error: 'bounce por pista: ' + unaPista.error };

  // ¿Quedó alguna pista muteada por el proceso?
  const st = window.state || {};
  const muteadasTrasExportar = Object.keys(st.channels || {})
    .filter((pista) => st.channels[pista] && st.channels[pista].muted === true)
    .filter((pista) => !muteadasAntes.has(pista));

  const delInforme = (informe) => {
    const master = (informe && informe.archivos || []).find((a) => a.clave === 'master')
      || (informe && informe.archivos || [])[0] || {};
    return { rms: Number(master.rms) || 0, pico: Number(master.pico) || 0, mudo: Boolean(master.mudo) };
  };

  return {
    mezcla: delInforme(mezclaCompleta),
    pista: delInforme(unaPista),
    muteadasTrasExportar,
  };
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('  [página]', e.message));
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 4000));

    const medida = await pagina.evaluate(medirEnLaPagina);
    await navegador.close();
    servidor.close();

    console.log('BOUNCE POR PISTA — ¿suena y aísla?\n');
    if (medida.error) {
      console.error(`  ✗ ${medida.error}`);
      process.exit(1);
    }

    const { mezcla, pista, muteadasTrasExportar } = medida;
    console.log(`  mezcla completa:   rms ${mezcla.rms.toFixed(5)} · pico ${mezcla.pico.toFixed(4)} · ${mezcla.mudo ? 'MUDA' : 'suena'}`);
    console.log(`  bounce de "kick":  rms ${pista.rms.toFixed(5)} · pico ${pista.pico.toFixed(4)} · ${pista.mudo ? 'MUDO' : 'suena'}`);
    console.log(`  pistas muteadas POR el export (nuevas): ${muteadasTrasExportar.length ? muteadasTrasExportar.join(', ') : '(ninguna)'}\n`);

    const fallos = [];
    if (mezcla.mudo || !(mezcla.rms > 1e-4)) {
      fallos.push('la MEZCLA COMPLETA sale muda: el arnés no está midiendo el motor (revisar el test antes que el bounce)');
    }
    if (pista.mudo || !(pista.rms > 1e-4)) {
      fallos.push('el bounce por pista sale MUDO: la síntesis offline por pista no está funcionando');
    }
    if (pista.rms >= mezcla.rms) {
      fallos.push(`el bounce NO aísla: "kick" solo (${pista.rms.toFixed(5)}) no tiene menos energía que la mezcla entera (${mezcla.rms.toFixed(5)}) — ¿se ignora soloPista?`);
    }
    if (muteadasTrasExportar.length) {
      fallos.push(`el proceso dejó pistas MUTEADAS: ${muteadasTrasExportar.join(', ')} — el usuario volvería a un mezclador mudo`);
    }

    if (fallos.length) {
      console.error('  ✗ FALLA:');
      for (const f of fallos) console.error(`     · ${f}`);
      process.exit(1);
    }
    console.log('  ✓ el bounce por pista sintetiza audio real, aísla la pista y devuelve los mutes a su sitio.');
  } catch (e) {
    if (navegador) { try { await navegador.close(); } catch (_e) {} }
    servidor.close();
    console.error('  ✗ error del arnés:', e.message);
    process.exit(1);
  }
})();

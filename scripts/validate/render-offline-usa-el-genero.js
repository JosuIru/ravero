#!/usr/bin/env node
/**
 * GUARDIÁN: EL RENDER OFFLINE TIENE QUE RENDERIZAR EL GÉNERO QUE SE LE PIDE.
 * =========================================================================
 * `exportarCancionOffline({ genero })` es la ruta REAL de export: el bounce por pista, los
 * stems y el pre-render de radio pasan por ahí. Monta el motor entero sobre un
 * OfflineAudioContext y le dice qué género quiere.
 *
 * EL RIESGO. Buena parte del camino de audio no recibe el género como parámetro: lo LEE de
 * `state.autoComposerGenre` en el momento del disparo (qué kit de batería sirve
 * `activeKitBuffers`, si el charles se remapea al ride, cuánto se afina la caja con
 * `snareTuneForGenre`, si entra la percusión auxiliar latina...). Si durante el render ese
 * estado no es el género pedido, el WAV sale con el timbre de OTRO género sin que nada
 * falle ni avise: no hay excepción, no hay log, solo un export que no suena como el directo.
 *
 * DE DÓNDE SALE ESTA SONDA (2026-08-18). Bisecando el siseo de bossanova, la pista de
 * charles AISLADA en el render offline midió pico 0,6016 IDÉNTICO antes y después de
 * cambiar el código que calcula su ganancia. Un cambio de código que no mueve ni un dígito
 * significa que ese código no corrió — y sobre esa bisección se construyeron dos arreglos
 * que resultaron inertes. Medir en el sitio equivocado cuesta más caro que no medir.
 *
 * MÉTODO. Se envuelven los puntos del camino de percusión que consultan el género y se
 * anota QUÉ género veían en cada disparo durante un render pedido explícitamente para otro.
 * Es una comprobación de identidad, no de sonido: o el render ve el género correcto o no.
 *
 * Uso: node scripts/validate/render-offline-usa-el-genero.js
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || process.env.CHROME_BIN || '/usr/bin/google-chrome';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };

function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let rel = decodeURIComponent(peticion.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const fichero = path.join(RAIZ, rel);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        respuesta.writeHead(404); respuesta.end('not found'); return;
      }
      respuesta.writeHead(200, { 'Content-Type': MIME[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

async function medirEnLaPagina() {
  if (typeof window.exportarCancionOffline !== 'function') {
    return { error: 'exportarCancionOffline no está expuesta' };
  }
  const generoDelDirecto = 'techno';   // deliberadamente distinto de los que se piden
  if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(generoDelDirecto);
  else if (window.state) window.state.autoComposerGenre = generoDelDirecto;

  const visto = {};
  const anotar = (donde, genero) => {
    if (!visto[donde]) visto[donde] = {};
    const clave = String(genero || '(vacío)');
    visto[donde][clave] = (visto[donde][clave] || 0) + 1;
  };
  const generoAhora = () => String((window.state || {}).autoComposerGenre || '');

  const originales = {};
  for (const nombre of ['realDrumPieceForSound', 'triggerRealDrumSample', 'maybeTriggerLatinAux']) {
    if (typeof window[nombre] === 'function') {
      originales[nombre] = window[nombre];
      window[nombre] = function envuelto(...resto) {
        anotar(nombre, generoAhora());
        return originales[nombre].apply(this, resto);
      };
    }
  }

  // SEGUNDA COMPROBACIÓN: ¿AÍSLA `soloPista`? Las capas que NO pasan por el mezclador
  // (percusión auxiliar latina → drumsBus directo) no tienen canal que silenciar, así que
  // un "solo" no puede quitarlas: se colarían en TODOS los bounces por pista.
  const fugas = [];
  for (const pistaSola of ['kick', 'bass']) {
    for (const k of Object.keys(visto)) delete visto[k];
    await window.exportarCancionOffline({
      segundos: 8, genero: 'bossanova', stems: false, download: false,
      restaurarDirecto: false, soloPista: pistaSola,
    });
    fugas.push({ pistaSola, sonaron: JSON.parse(JSON.stringify(visto)) });
  }

  const resultados = [];
  for (const generoPedido of ['bossanova', 'jazz']) {
    for (const k of Object.keys(visto)) delete visto[k];
    const informe = await window.exportarCancionOffline({
      segundos: 10, genero: generoPedido, stems: false, download: false, restaurarDirecto: false,
    });
    resultados.push({
      generoPedido,
      error: informe && informe.error ? informe.error : null,
      generoQueVioElAudio: JSON.parse(JSON.stringify(visto)),
      generoDelEstadoAlTerminar: generoAhora(),
    });
  }

  for (const [nombre, fn] of Object.entries(originales)) window[nombre] = fn;
  return { generoDelDirecto, resultados, fugas };
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new', protocolTimeout: 900000,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('  [página]', e.message));
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 4000));

    const salida = await pagina.evaluate(medirEnLaPagina);
    await navegador.close();
    servidor.close();
    if (salida.error) { console.error('  ✗ ' + salida.error); process.exit(1); }

    console.log(`EL RENDER OFFLINE, ¿RENDERIZA EL GÉNERO QUE SE LE PIDE?\n`);
    console.log(`  género dejado en el DIRECTO antes de exportar: "${salida.generoDelDirecto}"\n`);
    const fallos = [];
    for (const r of salida.resultados) {
      console.log(`  export pedido con genero:"${r.generoPedido}"` + (r.error ? `  ✗ ${r.error}` : ''));
      const puntos = Object.keys(r.generoQueVioElAudio);
      if (!puntos.length) console.log('      (el camino de percusión real no se ejecutó en este render)');
      for (const punto of puntos) {
        const cuentas = r.generoQueVioElAudio[punto];
        const detalle = Object.entries(cuentas).map(([g, n]) => `${g}×${n}`).join(', ');
        const correcto = Object.keys(cuentas).every((g) => g === r.generoPedido);
        console.log(`      ${punto.padEnd(24)} vio: ${detalle}   ${correcto ? '✓' : '✗ NO es el género pedido'}`);
        if (!correcto) fallos.push(`${punto} vio "${detalle}" al exportar "${r.generoPedido}"`);
      }
      console.log('');
    }

    console.log('¿AÍSLA EL BOUNCE POR PISTA? (bossanova, soloPista)\n');
    for (const f of salida.fugas) {
      const aux = (f.sonaron.maybeTriggerLatinAux) ? Object.values(f.sonaron.maybeTriggerLatinAux).reduce((a, b) => a + b, 0) : 0;
      const kit = (f.sonaron.triggerRealDrumSample) ? Object.values(f.sonaron.triggerRealDrumSample).reduce((a, b) => a + b, 0) : 0;
      console.log(`  solo "${f.pistaSola}": percusión auxiliar disparó ${aux} vez/veces` + (aux ? '  ✗ SE CUELA' : '  ✓')
        + `   · kit real ${kit}`);
      if (aux) fallos.push(`la percusión auxiliar suena en el bounce de "${f.pistaSola}" (no tiene canal que silenciar)`);
    }
    console.log('');
    console.log('──────── LECTURA ────────');
    console.log('Si el camino de audio ve un género distinto del pedido, el WAV exportado lleva el');
    console.log('timbre de otro género: otro kit, otra afinación de caja, otra percusión auxiliar.');
    console.log('No lanza ni avisa — solo no suena como el directo.\n');
    if (fallos.length) {
      console.error(`✗ ${fallos.length} punto(s) del camino de audio NO vieron el género pedido:`);
      for (const f of fallos) console.error(`   · ${f}`);
      process.exit(1);
    }
    console.log('✓ el camino de percusión vio el género pedido en todos los renders.');
  } catch (e) {
    try { if (navegador) await navegador.close(); } catch (_) { /* noop */ }
    servidor.close();
    console.error('  ✗ ' + ((e && e.message) || e));
    process.exit(1);
  }
})();

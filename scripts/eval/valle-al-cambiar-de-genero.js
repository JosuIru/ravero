#!/usr/bin/env node
/**
 * ¿HAY UN AGUJERO DE SONIDO AL CAMBIAR DE GÉNERO? — con RMS PROMEDIADO, no muestras sueltas.
 *
 * Origen (oído del usuario, 2026-08-04): *"se para todo el rato… sobre todo al cambiar de
 * género y entrar canción nueva"*.
 *
 * POR QUÉ HACE FALTA OTRA SONDA. `eval:transicion` ya imprime un "VALLE DE LA TRANSICIÓN",
 * pero su propia cabecera avisa de que ese eje NO ES FIABLE: muestrea el RMS de forma
 * INSTANTÁNEA cada 0,5 s y, en un género de textura escasa (techno = kick a negras y poco
 * más), la lectura salta sola entre −13 y −27 dB sin que ocurra nada. Con un umbral de
 * "−6 dB del techo" eso pinta valles de 13 s que no existen — ya se persiguió ese fantasma
 * una vez y costó descartar a mano el trinquete de ganancia y el gobernador de densidad.
 * La conclusión que dejó escrita fue: *"para juzgar nivel de verdad hace falta RMS PROMEDIADO
 * en ventana"*. Esto es eso.
 *
 * CÓMO MIDE, para que se pueda discutir:
 *  - Un AnalyserNode colgado de la salida del máster, leído cada 40 ms.
 *  - La energía se ACUMULA en ventanas de 1 s y se promedia: una ventana de 1 s a −40 dB
 *    significa que durante ese segundo entero no sonó nada, no que una muestra cayera.
 *  - Se graban N segundos antes del cambio (referencia) y M después.
 *  - "Agujero" = ventanas consecutivas por debajo de (referencia − CAIDA_dB).
 *
 * Uso:  node scripts/eval/valle-al-cambiar-de-genero.js [--saltos 3] [--antes 8] [--despues 25]
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.flac': 'audio/flac' };

const argumentos = process.argv.slice(2);
function opcion(nombre, porDefecto) {
  const i = argumentos.indexOf(`--${nombre}`);
  return i === -1 ? porDefecto : (Number(argumentos[i + 1]) || porDefecto);
}
const SEGUNDOS_ANTES = opcion('antes', 8);
const SEGUNDOS_DESPUES = opcion('despues', 25);
const CAIDA_DB = opcion('caida', 12);   // cuánto hay que bajar para llamarlo agujero
const SALTOS = opcion('saltos', 3);     // cuántos cambios de género encadenar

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

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', () => {});
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 4000));

    const resultado = await pagina.evaluate(async (cfg) => {
      const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
      const salida = { pasos: [], error: null };

      // Arrancar el motor como lo haría el usuario: AutoDJ encendido y transporte en marcha.
      // Sin el AutoDJ no se compone nada y el máster se queda en silencio — y entonces esta
      // sonda compararía silencio contra silencio y aprobaría siempre.
      try {
        if (window.state) {
          window.state.autoComposerEnabled = true;
          if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(true);
        }
        if (typeof window.startPlayback === 'function') window.startPlayback();
        else document.getElementById('playBtn')?.click();
      } catch (e) { salida.error = 'no se pudo arrancar: ' + e.message; return salida; }
      await esperar(6000);
      if (!window.audioCtx || !window.masterOutputGain) { salida.error = 'sin audioCtx/masterOutputGain'; return salida; }
      try { await window.audioCtx.resume(); } catch (e) { /* ya estaba */ }

      // Medidor propio: energía acumulada en ventanas de 1 s (RMS promediado de verdad).
      const analizador = window.audioCtx.createAnalyser();
      analizador.fftSize = 2048;
      window.masterOutputGain.connect(analizador);
      const buffer = new Float32Array(analizador.fftSize);
      let energia = 0, muestras = 0;
      const ventanas = [];
      const tomar = () => {
        analizador.getFloatTimeDomainData(buffer);
        for (let i = 0; i < buffer.length; i += 1) { energia += buffer[i] * buffer[i]; muestras += 1; }
      };
      const cerrarVentana = () => {
        const rms = muestras ? Math.sqrt(energia / muestras) : 0;
        ventanas.push({ t: ventanas.length, db: 20 * Math.log10(Math.max(rms, 1e-7)) });
        energia = 0; muestras = 0;
      };
      const lector = setInterval(tomar, 40);
      const cerrador = setInterval(cerrarVentana, 1000);

      // Se alternan familias A PROPÓSITO (electrónico ↔ banda ↔ acústico): el cambio de
      // formación completa es donde más trabajo hay que rehacer al saltar.
      const generos = (Array.isArray(window.__VALLE_GENEROS) && window.__VALLE_GENEROS.length)
        ? window.__VALLE_GENEROS
        : ['techno', 'reggae', 'trance', 'metal', 'house', 'celtic'];
      const nSaltos = Math.min(cfg.saltos, generos.length - 1);

      // Fijar el género de partida y dejar que se asiente.
      try { window.setAutoComposerGenre(generos[0], { mode: 'manual', apply: 'smooth' }); } catch (e) {}
      await esperar(10000);

      for (let i = 0; i < nSaltos; i += 1) {
        const desde = generos[i], hacia = generos[i + 1];
        const marcaAntes = ventanas.length;
        await esperar(cfg.antes * 1000);
        const marcaCambio = ventanas.length;
        try { window.setAutoComposerGenre(hacia, { mode: 'manual', apply: 'smooth' }); } catch (e) {}
        await esperar(cfg.despues * 1000);
        salida.pasos.push({
          desde, hacia,
          antes: ventanas.slice(marcaAntes, marcaCambio).map((v) => v.db),
          despues: ventanas.slice(marcaCambio).map((v) => v.db),
        });
      }
      clearInterval(lector); clearInterval(cerrador);
      return salida;
    }, { saltos: SALTOS, antes: SEGUNDOS_ANTES, despues: SEGUNDOS_DESPUES });

    await navegador.close();
    servidor.close();

    if (resultado.error) {
      console.error(`✗ ${resultado.error}`);
      process.exit(2);
    }

    console.log('AGUJERO AL CAMBIAR DE GÉNERO — RMS promediado en ventanas de 1 s\n');
    console.log(`  referencia = mediana de los ${SEGUNDOS_ANTES}s previos · agujero = ventanas por debajo de referencia −${CAIDA_DB} dB\n`);

    const mediana = (a) => {
      const o = [...a].sort((x, y) => x - y);
      return o.length ? o[Math.floor(o.length / 2)] : -99;
    };
    // SIN SEÑAL NO SE OPINA. Si el motor no llegó a sonar en headless, la referencia se va a
    // −60 dB y cualquier comparación es ruido contra ruido: aprobaría siempre. Pasó en la
    // primera corrida de esta sonda, y un guardián que aprueba por falta de datos es peor que
    // no tenerlo (misma regla que canales-sin-ruta).
    const SUELO_DE_SEÑAL_DB = -45;
    const referencias = resultado.pasos.map((p) => mediana(p.antes));
    if (!referencias.length || referencias.every((db) => db < SUELO_DE_SEÑAL_DB)) {
      console.log(`  referencias medidas: ${referencias.map((d) => d.toFixed(1) + ' dB').join(', ') || '(ninguna)'}`);
      console.log(`\n⚠ El motor no llegó a sonar en headless (todas las referencias por debajo de ${SUELO_DE_SEÑAL_DB} dB).`);
      console.log('  NO opino sobre el valle: comparar silencio con silencio aprobaría siempre.');
      console.log('  Para medir de verdad hace falta una sesión con audio real sonando.');
      process.exit(2);
    }

    let fallos = 0;
    for (const paso of resultado.pasos) {
      const referencia = mediana(paso.antes);
      const umbral = referencia - CAIDA_DB;
      if (referencia < SUELO_DE_SEÑAL_DB) {
        console.log(`  ${paso.desde} → ${paso.hacia}:  referencia ${referencia.toFixed(1)} dB — sin señal, se omite\n`);
        continue;
      }
      let mayorRacha = 0, racha = 0, minimo = 0, tMin = -1;
      paso.despues.forEach((db, i) => {
        if (db < umbral) { racha += 1; mayorRacha = Math.max(mayorRacha, racha); } else racha = 0;
        if (i === 0 || db < minimo) { minimo = db; tMin = i; }
      });
      const perfil = paso.despues.map((db) => (db < umbral ? '·' : '#')).join('');
      console.log(`  ${paso.desde} → ${paso.hacia}`);
      console.log(`     referencia ${referencia.toFixed(1)} dB · mínimo ${minimo.toFixed(1)} dB en t=+${tMin}s`);
      console.log(`     ${perfil}   (# suena · · por debajo del umbral)`);
      console.log(`     agujero más largo: ${mayorRacha} s`);
      // 2 s ya se oyen como un parón: en la primera corrida, techno→reggae cayó a −39,9 dB
      // (22 dB por debajo de su referencia) durante 2 s justo al entrar, y eso es audible.
      if (mayorRacha >= 2) { fallos += 1; console.log(`     ⚠ hueco de ${mayorRacha} s`); }
      console.log('');
    }
    if (fallos) {
      console.log(`⚠ ${fallos} de ${resultado.pasos.length} cambios dejan un hueco de 2 s o más.`);
      process.exit(1);
    }
    console.log('✓ Ningún cambio de género deja un hueco de 2 s o más.');
    process.exit(0);
  } catch (error) {
    if (navegador) await navegador.close().catch(() => {});
    servidor.close();
    console.error('[valle] error de ejecución:', error.message);
    process.exit(2);
  }
})();

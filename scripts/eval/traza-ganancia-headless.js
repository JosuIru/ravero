#!/usr/bin/env node
/**
 * TRAZEO POR NOTA, HEADLESS — ¿quién multiplicó qué, sin abrir la consola?
 * ============================================================================
 * Envuelve la sonda viva (src/debug/traza-ganancia-nota.js, window.TrazaNota)
 * en el arnés headless estándar: arranca el motor, fija el género con el setter
 * canónico, espera a la fase de CUERPO (misma disciplina que track-balance:
 * medir la intro es medir la respiración, no la mezcla), captura unos segundos
 * de notas y agrega por pista×fuente la mediana de cada factor en dB.
 *
 * Nace del caso rock (calibración 2026-07-31): el protagonista medía −8,7 dB
 * bajo su objetivo y la corrección de GANANCIA no lo movió — había que ver la
 * descomposición del pico nota a nota para saber si el agujero es el fader
 * (gobierno) o un multiplicador de la fuente.
 *
 * Uso:
 *   node scripts/eval/traza-ganancia-headless.js --genre=rock
 *   node scripts/eval/traza-ganancia-headless.js --genre=hardtechno --cara=mainstage   # fija la cara, como track-balance
 *   node scripts/eval/traza-ganancia-headless.js --genre=rock --settle=25 --trace=20
 *   node scripts/eval/traza-ganancia-headless.js --genre=trance --escritores=lead,instrument
 *   node scripts/eval/traza-ganancia-headless.js --genre=country --knob=VOZ_PRINCIPAL_DB=4   # el lado A de un A/B
 *
 * --escritores: QUIÉN PONE EL FADER (2026-10-08). Desde que el fader de las melódicas vive en el
 * nodo del canal (10-06), la traza por nota lo ve a +0 dB aunque la pista esté a 0,4: el barrido
 * nocturno señalaba la voz principal enterrada en 13 géneros y la traza decía "nadie la baja". Con
 * esta opción se espía el `volume` de esos canales desde el arranque y se lista, por autor (primer
 * marco de src/ o app.js en la pila), cuántas veces escribió y el último valor que dejó.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

function argVal(nombre, porDefecto) {
  const conIgual = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return conIgual ? conIgual.slice(nombre.length + 3) : porDefecto;
}
const GENERO = String(argVal('genre', 'rock')).toLowerCase();
const SETTLE_S = Math.max(5, Number(argVal('settle', '22')) || 22);
const TRACE_S = Math.max(4, Number(argVal('trace', '16')) || 16);
const PISTAS_ESPIADAS = String(argVal('escritores', '')).split(',').map((pista) => pista.trim()).filter(Boolean);
// --cara=nombre (2026-11-04): fija la cara (receta) como track-balance --cara; sin ella cada pasada sortea y la traza de
// una cara hundida salía de su hermana.
const CARA = String(argVal('cara', ''));

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const archivo = path.join(repo, rel);
      if (!archivo.startsWith(repo) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(archivo)] || 'application/octet-stream' });
      fs.createReadStream(archivo).pipe(res);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

const aDb = (v) => (Number(v) > 0 ? 20 * Math.log10(Number(v)) : -Infinity);
const dbTexto = (v) => {
  const db = aDb(v);
  if (db === -Infinity) return '−∞';
  return (db >= 0 ? '+' : '') + db.toFixed(1);
};

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'new',
      protocolTimeout: 0,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('  [pageerror]', e.message));
    // --knob=NOMBRE=valor (repetible, 2026-10-18): el mismo ?knob= que usa escucha.html, para trazar el lado A de un A/B.
    const knobsDeUrl = process.argv.filter((arg) => arg.startsWith('--knob=')).map((arg) => 'knob=' + encodeURIComponent(arg.slice(7)));
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html${knobsDeUrl.length ? '?' + knobsDeUrl.join('&') : ''}`, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 3500));

    if (CARA) {
      await pagina.evaluate((cara) => {
        const rerollConCara = window.rerollAutoComposerSongVariation;
        if (typeof rerollConCara !== 'function') return;
        window.rerollAutoComposerSongVariation = function (...resto) { window.forceSongRecipe?.(cara); return rerollConCara.apply(this, resto); };
      }, CARA);
    }
    console.log(`TRAZEO HEADLESS — ${GENERO}${CARA ? ' · cara ' + CARA : ''} (settle ${SETTLE_S}s, captura ${TRACE_S}s)`);
    const resultado = await pagina.evaluate(async ({ genero, settleS, traceS, pistasEspiadas }) => {
      const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
      const state = window.state || {};
      if (!window.TrazaNota) return { error: 'TrazaNota no cargada (¿src/debug/traza-ganancia-nota.js en el manifest?)' };

      // Espía de faders: se re-arma cada 300 ms porque los canales pueden recrearse (cambio de género).
      const escrituras = {};
      const autorDeLaPila = () => {
        // Tres marcos del motor: el primero suele ser el embudo (setChannelVolume) y el que decide
        // es el de debajo.
        const marcos = String(new Error().stack || '').split('\n').slice(3);
        const cadena = [];
        for (const marco of marcos) {
          const encontrado = marco.match(/at (?:([\w$.<>]+) )?\(?.*?\/((?:src\/[^:]+)|app\.js):(\d+)/);
          if (encontrado) cadena.push(`${encontrado[2].replace(/^src\//, '')}:${encontrado[3]} ${encontrado[1] || ''}`.trim());
          if (cadena.length === 3) break;
        }
        return cadena.join(' ← ') || '?';
      };
      const armarEspia = () => {
        for (const pista of pistasEspiadas) {
          const canal = state.channels && state.channels[pista];
          if (!canal || canal.__espiaVolumen) continue;
          let valor = canal.volume;
          Object.defineProperty(canal, 'volume', {
            configurable: true, enumerable: true,
            get() { return valor; },
            set(nuevo) {
              if (Number(nuevo) !== Number(valor)) {
                const autor = autorDeLaPila();
                const porPista = escrituras[pista] || (escrituras[pista] = {});
                const fila = porPista[autor] || (porPista[autor] = { veces: 0, ultimo: null, minimo: Infinity });
                fila.veces += 1; fila.ultimo = Number(nuevo); fila.minimo = Math.min(fila.minimo, Number(nuevo));
              }
              valor = nuevo;
            },
          });
          canal.__espiaVolumen = true;
        }
      };
      const relojDelEspia = pistasEspiadas.length ? setInterval(armarEspia, 300) : null;
      armarEspia();

      if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(genero, { apply: true });
      else state.autoComposerGenre = genero;
      state.autoComposerGenreManualLock = true;
      state.autoComposerLockedGenre = String(state.autoComposerGenre || genero);
      state.autoComposerIntensity = 0.55;
      try { if (window.audioCtx?.state === 'suspended') await window.audioCtx.resume(); } catch (_e) {}
      if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(true);
      let esperado = 0;
      while (esperado < 25000) {
        try { if (window.audioCtx?.state === 'suspended') await window.audioCtx.resume(); } catch (_e) {}
        if (state.playing && window.audioCtx?.state === 'running') break;
        await esperar(500); esperado += 500;
      }
      if (!state.playing) return { error: 'no arrancó el transporte' };
      await esperar(settleS * 1000);
      // A fase de cuerpo (tope 75 s): capturar la intro sería trazar la respiración.
      const esFaseCuerpo = () => /^(groove|peak|drop|build)$/.test(String(state.autoComposerMacroPhase || '').toLowerCase());
      const topeFase = Date.now() + 75000;
      while (!esFaseCuerpo() && Date.now() < topeFase) await esperar(1000);

      window.TrazaNota.limpiar();
      window.TrazaNota.activa = true;
      await esperar(traceS * 1000);
      window.TrazaNota.activa = false;

      // Agregar EN PÁGINA (las entradas pueden ser miles; fuera solo va el resumen).
      const mediana = (valores) => {
        const ordenados = valores.slice().sort((a, b) => a - b);
        const mitad = Math.floor(ordenados.length / 2);
        return ordenados.length % 2 ? ordenados[mitad] : (ordenados[mitad - 1] + ordenados[mitad]) / 2;
      };
      const grupos = new Map();
      const silenciadas = {};
      for (const entrada of window.TrazaNota.entradas) {
        if (entrada.ruta === 'CALLADA' || entrada.ruta === 'BLOQUEADA') {
          const claveSilencio = `${entrada.pista} · ${entrada.motivo}`;
          silenciadas[claveSilencio] = (silenciadas[claveSilencio] || 0) + 1;
          continue;
        }
        const clave = `${entrada.pista} · ${entrada.fuente} · ${entrada.ruta}`;
        if (!grupos.has(clave)) grupos.set(clave, []);
        grupos.get(clave).push(entrada);
      }
      const resumen = [];
      for (const [clave, notas] of grupos) {
        const fila = { clave, notas: notas.length, picoMediano: mediana(notas.map((n) => n.pico)) };
        const nombresDeFactores = new Set();
        for (const nota of notas) for (const nombre of Object.keys(nota.factores || {})) nombresDeFactores.add(nombre);
        fila.factores = {};
        for (const nombre of nombresDeFactores) {
          const valores = notas.map((n) => n.factores?.[nombre]).filter((v) => Number.isFinite(Number(v)));
          if (valores.length) fila.factores[nombre] = mediana(valores);
        }
        resumen.push(fila);
      }
      // Faders vivos al terminar la captura, para leer el gobierno junto a la fuente.
      const faders = {};
      for (const [id, canal] of Object.entries(state.channels || {})) {
        faders[id] = { volume: Number(canal.volume), muted: Boolean(canal.muted), sello: canal.__silencioIntencional || null };
      }
      if (relojDelEspia) clearInterval(relojDelEspia);
      return {
        escrituras,
        generoReal: String(state.autoComposerGenre || '?'),
        fase: String(state.autoComposerMacroPhase || '?'),
        totalNotas: window.TrazaNota.entradas.length,
        resumen, silenciadas, faders,
      };
    }, { genero: GENERO, settleS: SETTLE_S, traceS: TRACE_S, pistasEspiadas: PISTAS_ESPIADAS });

    if (resultado.error) { console.error('✗', resultado.error); process.exitCode = 1; return; }
    console.log(`género=${resultado.generoReal} fase=${resultado.fase} · ${resultado.totalNotas} notas capturadas\n`);
    resultado.resumen.sort((a, b) => String(a.clave).localeCompare(String(b.clave)));
    for (const fila of resultado.resumen) {
      console.log(`■ ${fila.clave} — ${fila.notas} notas, pico mediano ${dbTexto(fila.picoMediano)} dB`);
      const factores = Object.entries(fila.factores)
        .map(([nombre, valor]) => [nombre, aDb(valor)])
        .sort((a, b) => a[1] - b[1]);   // el factor que más hunde, primero
      for (const [nombre, db] of factores) {
        const texto = db === -Infinity ? '−∞' : (db >= 0 ? '+' : '') + db.toFixed(1);
        console.log(`     ${texto.padStart(7)} dB  ${nombre}`);
      }
    }
    const claves = Object.keys(resultado.silenciadas || {});
    if (claves.length) {
      console.log('\nNotas que NO sonaron:');
      for (const clave of claves) console.log(`  ${clave}: ${resultado.silenciadas[clave]}`);
    }
    console.log('\nFaders al cierre (volume · sello):');
    for (const [id, fader] of Object.entries(resultado.faders).sort()) {
      if (!Number.isFinite(fader.volume)) continue;
      console.log(`  ${id.padEnd(16)} ${fader.volume.toFixed(3)}${fader.muted ? '  MUTED' : ''}${fader.sello ? `  sello=${fader.sello}` : ''}`);
    }
    for (const [pista, porAutor] of Object.entries(resultado.escrituras || {})) {
      console.log(`\nQuién escribió el fader de ${pista} (veces · último · mínimo):`);
      const filas = Object.entries(porAutor).sort((a, b) => b[1].veces - a[1].veces);
      for (const [autor, fila] of filas) console.log(`  ${String(fila.veces).padStart(5)} · ${fila.ultimo.toFixed(3)} · ${fila.minimo.toFixed(3)}\n          ${autor}`);
    }
  } catch (e) {
    console.error('✗', e.message);
    process.exitCode = 1;
  } finally {
    if (navegador) await navegador.close();
    servidor.close();
  }
})();

#!/usr/bin/env node
/**
 * ¿QUIÉN COMPONE Y QUIÉN CALLA? — y, si calla, QUIÉN LE MANDÓ CALLAR.
 * ============================================================================
 * `eval:hambruna` dice si una pista tiene notas y si el gobernador de densidad le da
 * turno. No dice lo que hace falta cuando un clip sale vacío: QUIÉN lo vació. Y hay media
 * docena de autoridades que pueden hacerlo —el plan de capas por sección, el section-gate
 * de banda, los turnos de solo del combo, el reposo intencional— así que sin el nombre del
 * culpable el diagnóstico es adivinar.
 *
 * Cada clip lleva `__compositionTrace` con el generador y el rol que lo escribió. Esto lo
 * agrupa por pista: cuántos clips, cuántas notas, y el reparto de quién los llenó o vació.
 *
 * Lo que encontró el día que se escribió (2026-09-13, jazz): `keys` salía
 * `JazzComping/rhythm` en 15 de 15 clips mientras `guitar_lead` acumulaba
 * `VACIO:ComboSoloTurns/viento-escucha` — el viento callaba para dejarle el solo al piano
 * y el piano seguía acompañando. Un tercio de la canción sin solista, invisible para
 * cualquier vara de espectro.
 *
 * ADEMÁS avisa de DOS MELODÍAS A LA VEZ: cruza por compás absoluto los clips de rol `lead`
 * de pistas distintas. Los clips de dos pistas no comparten rejilla, así que dos solistas
 * pueden solaparse en los bordes sin que ninguna tabla lo declare.
 *
 * DOS TRAMPAS DE ESTA SONDA (las dos costaron un veredicto falso el mismo día):
 *  · VENTANA. Con 30 s solo se ve intro/groove. El brass de jazz salía "7 de 12 clips
 *    vacíos" y estaba OFF POR DISEÑO en esas secciones; a 90 s, 15 de 15 con notas.
 *    Por eso el defecto son 90 s. Nada que dependa de la sección se juzga con menos.
 *  · LA SEMILLA NO FIJA LA CANCIÓN. Dos corridas con la misma semilla dan distinto número
 *    de clips (26, 32, 43…) porque la ventana cae en otro punto. Los números ABSOLUTOS no
 *    se comparan entre corridas: compara proporciones y usa varias semillas.
 *
 * Uso:
 *   node scripts/eval/quien-compone.js --generos=funk,ska --semilla=7 [--segundos=90]
 */
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const TIPOS = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.flac': 'audio/flac',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
};

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}

function arrancarServidor() {
  return new Promise((resolver) => {
    const servidor = http.createServer((peticion, respuesta) => {
      const relativa = decodeURIComponent(peticion.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const fichero = path.join(RAIZ, relativa);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        respuesta.writeHead(404); respuesta.end(); return;
      }
      respuesta.writeHead(200, { 'Content-Type': TIPOS[path.extname(fichero)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolver(servidor));
  });
}

// Corre DENTRO de la página.
function censarEnLaPagina() {
  const porPista = {};
  const melodicoPorCompas = {};
  for (const clip of (window.arrangementState?.clips || [])) {
    const pista = String(clip.trackId || '').toLowerCase();
    if (!pista) continue;
    const fila = porPista[pista] = porPista[pista] || { clips: 0, vacios: 0, notas: 0, porQuien: {} };
    const midi = clip.midiClipId && window.getMidiClip ? window.getMidiClip(clip.midiClipId) : null;
    const cuantasNotas = (midi && Array.isArray(midi.notes)) ? midi.notes.length : 0;
    const traza = clip.__compositionTrace || (midi && midi.__compositionTrace) || null;
    const quien = traza ? `${traza.generator || '?'}/${traza.role || '?'}` : (cuantasNotas ? 'sin-traza' : 'SIN TRAZA');
    fila.clips += 1;
    fila.notas += cuantasNotas;
    if (!cuantasNotas) fila.vacios += 1;
    const etiqueta = cuantasNotas ? quien : `VACIO:${quien}`;
    fila.porQuien[etiqueta] = (fila.porQuien[etiqueta] || 0) + 1;

    // Para el aviso de dos solistas: qué pistas tienen notas de rol 'lead' en cada compás.
    if (cuantasNotas && traza && String(traza.role || '') === 'lead') {
      const inicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
      const largo = Math.max(1, Math.round(Number(clip.durationBars) || 1));
      for (let compas = inicio; compas < inicio + largo; compas += 1) {
        (melodicoPorCompas[compas] = melodicoPorCompas[compas] || []).push(pista);
      }
    }
  }
  const solapados = Object.entries(melodicoPorCompas)
    .filter(([, pistas]) => new Set(pistas).size > 1)
    .map(([compas]) => Number(compas)).sort((a, b) => a - b);
  return {
    genero: String(window.state?.autoComposerGenre || '?'),
    compasDeCancion: window.state?.autoComposerBarEnCancion,
    conSolista: Object.keys(melodicoPorCompas).length,
    solapados,
    porPista,
  };
}

(async () => {
  const generos = String(valorDeArgumento('generos', 'jazz')).split(',').map((g) => g.trim()).filter(Boolean);
  const semilla = Number(valorDeArgumento('semilla', '7')) || 7;
  const segundos = Math.max(20, Number(valorDeArgumento('segundos', '90')) || 90);
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  const navegador = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 0,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
  });
  console.log(`\n¿QUIÉN COMPONE Y QUIÉN CALLA? — ${segundos}s por género · semilla ${semilla}`);
  try {
    for (const genero of generos) {
      const pagina = await navegador.newPage();
      try {
        await pagina.evaluateOnNewDocument((raiz) => {
          let estado = raiz;
          Math.random = function random() {
            estado = (estado + 0x6D2B79F5) >>> 0; let t = estado;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
        }, semilla);
        await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 120000 });
        await new Promise((r) => setTimeout(r, 3500));
        await pagina.evaluate((g) => {
          document.getElementById('playBtn')?.click();
          window.setAutoComposerEnabled?.(true);
          window.setAutoComposerGenre(g, { apply: true });
          window.state.autoComposerGenreManualLock = true;
        }, genero);
        await new Promise((r) => setTimeout(r, segundos * 1000));
        const informe = await pagina.evaluate(censarEnLaPagina);

        console.log(`\n=== ${genero}${informe.genero !== genero ? ` (el motor quedó en "${informe.genero}")` : ''} · compás ${informe.compasDeCancion} ===`);
        const filas = Object.entries(informe.porPista).sort((a, b) => b[1].notas - a[1].notas);
        for (const [pista, datos] of filas) {
          const aviso = datos.notas === 0 ? '   ← MUDA'
            : (datos.vacios > datos.clips / 2 ? '   ← más de la mitad de sus clips, vacíos' : '');
          console.log(`  ${pista.padEnd(15)} clips ${String(datos.clips).padStart(3)}  vacíos ${String(datos.vacios).padStart(3)}  notas ${String(datos.notas).padStart(5)}${aviso}`);
          for (const [quien, veces] of Object.entries(datos.porQuien).sort((a, b) => b[1] - a[1])) {
            console.log(`        ${String(veces).padStart(3)} × ${quien}`);
          }
        }
        console.log(`  compases con solista: ${informe.conSolista}`);
        console.log(`  DOS MELODÍAS A LA VEZ: ${informe.solapados.length ? informe.solapados.join(', ') : 'ninguna'}`);
      } catch (error) {
        console.log(`  ${genero}: ERROR ${error.message}`);
      } finally {
        await pagina.close().catch(() => {});
      }
    }
  } finally {
    await navegador.close().catch(() => {});
    servidor.close();
  }
})();

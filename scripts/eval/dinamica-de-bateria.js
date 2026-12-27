#!/usr/bin/env node
/**
 * DINÁMICA DE LA BATERÍA — ¿revienta, respira y se luce, o va siempre a la misma intensidad? (2026-11-05)
 * ================================================================================================
 * El usuario: «un batería de verdad sabe cuándo reventar, cuándo respirar y cuándo lucirse… las nuestras siempre
 * suenan parecido de intensidad». El censo de batería engancha triggerArrangementTrackStep y NO ve lo que el baterista
 * de banda añade (fantasmas, empujones, redobles: van directos a triggerRealDrumSample). Esto escucha en el punto más
 * bajo —el sample que suena— en DIRECTO, y apunta cada golpe con su fuerza, el fader de su canal, compás, sección y
 * fase. La lectura (scripts/oido/dinamica-de-bateria-golpes.py) pone al lado a bateristas reales de Groove MIDI con la
 * misma regla.
 * Uso: node scripts/eval/dinamica-de-bateria.js --generos=rock,funk --segundos=300 --salida=reportes/eval/dinamica-bateria
 * Pesada (Chrome sonando en tiempo real, un género detrás de otro): de noche.
 */
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}

function arrancarServidor() {
  return new Promise((resolver) => {
    const servidor = http.createServer((peticion, respuesta) => {
      const relativa = decodeURIComponent(peticion.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const fichero = path.join(RAIZ, relativa);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) { respuesta.writeHead(404); respuesta.end(); return; }
      respuesta.writeHead(200, { 'Content-Type': TIPOS[path.extname(fichero)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolver(servidor));
  });
}

// Dentro de la página: envuelve el disparo del sample y apunta cada golpe.
function instalarOido() {
  const original = window.triggerRealDrumSample;
  if (typeof original !== 'function' || window.__golpesDeBateria) return false;
  window.__golpesDeBateria = [];
  const canalDe = (sonido) => {
    const nombre = String(sonido || '').toLowerCase();
    if (/kick/.test(nombre)) return 'kick';
    if (/snare|rim/.test(nombre)) return 'snare';
    if (/hat/.test(nombre)) return 'hihat';
    if (/clap/.test(nombre)) return 'clap';
    return 'hihat'; // platos y toms cuelgan del canal de charles en el kit de banda
  };
  window.triggerRealDrumSample = function oido(sonido, fuerza, cuando) {
    const resultado = original.apply(this, arguments);
    try {
      const estado = window.state || {};
      const canal = (estado.channels || {})[canalDe(sonido)] || {};
      if (window.__golpesDeBateria.length < 200000) {
        window.__golpesDeBateria.push([String(sonido), Math.round(Number(fuerza) * 1000) / 1000,
          Math.round(Number(cuando || (window.audioCtx && window.audioCtx.currentTime) || 0) * 1000) / 1000,
          canal.muted ? 0 : Math.round(Number(canal.volume ?? 1) * 1000) / 1000,
          Number(estado.autoComposerBarCounter) || 0, String(estado.autoComposerBandSection || ''),
          String(estado.autoComposerMacroPhase || ''), Number(estado.autoComposerSongCounter) || 0,
          Math.round(Number(estado.bpm) || 0), resultado === false ? 0 : 1]);
      }
    } catch (error) { /* el oído nunca rompe el audio */ }
    return resultado;
  };
  // LO PEDIDO ANTES DEL TECHO (11-05, punk): triggerKick y triggerSnare cortan en seco a 1,30 y 1,35 tras multiplicar por
  // el perfil del género (kickPunch, snareCrack). Lo que llega al sample es lo CORTADO; aquí se apunta lo que se pidió,
  // para saber cuánto se pasa y dimensionar el arreglo. [pieza, pedido × perfil, cuando].
  window.__pedidasDeBateria = [];
  for (const [pieza, nombreDelDisparo, campoDelPerfil] of [['kick', 'triggerKick', 'kickPunch'], ['snare', 'triggerSnare', 'snareCrack']]) {
    const disparoOriginal = window[nombreDelDisparo];
    if (typeof disparoOriginal !== 'function') continue;
    window[nombreDelDisparo] = function pedido(contexto, ganancia, cuando, fuerza) {
      try {
        const perfil = typeof window.getAutoComposerRhythmVoiceProfile === 'function' ? window.getAutoComposerRhythmVoiceProfile() : {};
        if (window.__pedidasDeBateria.length < 200000) {
          window.__pedidasDeBateria.push([pieza, Math.round(Number(fuerza ?? 1) * (Number(perfil[campoDelPerfil]) || 1) * 1000) / 1000,
            Math.round(Number(cuando) * 1000) / 1000]);
        }
      } catch (error) { /* el oído nunca rompe el audio */ }
      return disparoOriginal.apply(this, arguments);
    };
  }
  // Los toms no pasan por el sample: triggerTom(ctx, canal, cuando, fuerza, tipo).
  const tomOriginal = window.triggerTom;
  if (typeof tomOriginal === 'function') {
    window.triggerTom = function oidoDelTom(contexto, ganancia, cuando, fuerza, tipo) {
      const resultado = tomOriginal.apply(this, arguments);
      try {
        const estado = window.state || {};
        const canal = (estado.channels || {}).snare || {};
        window.__golpesDeBateria.push([`tom-${tipo || 'mid'}`, Math.round(Number(fuerza ?? 1) * 1000) / 1000,
          Math.round(Number(cuando) * 1000) / 1000, canal.muted ? 0 : Math.round(Number(canal.volume ?? 1) * 1000) / 1000,
          Number(estado.autoComposerBarCounter) || 0, String(estado.autoComposerBandSection || ''),
          String(estado.autoComposerMacroPhase || ''), Number(estado.autoComposerSongCounter) || 0, Math.round(Number(estado.bpm) || 0), 1]);
      } catch (error) { /* el oído nunca rompe el audio */ }
      return resultado;
    };
  }
  return true;
}

// TRES TOMAS DE NIVEL (RMS por bloque de 4096, con su audioCtx.currentTime): el bus de batería ya con faders y su ganancia
// de bus, su salida tras glue y limitador, y el máster. Golpes, bus y máster salen del mismo directo: si lo que el
// baterista toca se mueve y el bus no, lo aplana la mesa; si el bus se mueve y el máster no, el limitador.
function instalarTomasDeNivel() {
  const contexto = window.audioCtx;
  if (!contexto || window.__nivelesDeBateria) return false;
  window.__nivelesDeBateria = { bus: [], salida: [], master: [] };
  const tomas = { bus: window.drumsBus, salida: window.drumsBusPresenceNode, master: window.masterBus };
  for (const [nombre, nodo] of Object.entries(tomas)) {
    if (!nodo) continue;
    const procesador = contexto.createScriptProcessor(4096, 2, 1);
    procesador.onaudioprocess = (evento) => {
      let suma = 0; const canales = evento.inputBuffer.numberOfChannels;
      for (let canal = 0; canal < canales; canal += 1) { const datos = evento.inputBuffer.getChannelData(canal); for (let i = 0; i < datos.length; i += 1) suma += datos[i] * datos[i]; }
      window.__nivelesDeBateria[nombre].push([Math.round(evento.playbackTime * 1000) / 1000, Math.sqrt(suma / (evento.inputBuffer.length * canales))]);
    };
    const mudo = contexto.createGain(); mudo.gain.value = 0;
    nodo.connect(procesador); procesador.connect(mudo); mudo.connect(contexto.destination);
  }
  return true;
}

(async () => {
  const generos = String(valorDeArgumento('generos', 'rock')).split(',').map((genero) => genero.trim()).filter(Boolean);
  const segundos = Math.max(30, Number(valorDeArgumento('segundos', '300')) || 300);
  const semilla = Number(valorDeArgumento('semilla', '7')) || 7;
  const carpetaDeSalida = path.resolve(valorDeArgumento('salida', path.join(RAIZ, 'reportes', 'eval', 'dinamica-bateria')));
  fs.mkdirSync(carpetaDeSalida, { recursive: true });
  const servidor = await arrancarServidor();
  const navegador = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 0,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  try {
    for (const genero of generos) {
      const pagina = await navegador.newPage();
      try {
        await pagina.evaluateOnNewDocument((raiz) => {
          let estado = raiz;
          Math.random = function random() {
            estado = (estado + 0x6D2B79F5) >>> 0; let mezcla = estado;
            mezcla = Math.imul(mezcla ^ (mezcla >>> 15), mezcla | 1);
            mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
            return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
          };
          try { localStorage.clear(); } catch (error) { /* sin almacén */ }
        }, semilla);
        await pagina.goto(`http://127.0.0.1:${servidor.address().port}/index.html`, { waitUntil: 'networkidle2', timeout: 120000 });
        await new Promise((resolver) => setTimeout(resolver, 3500));
        const instalado = await pagina.evaluate(instalarOido);
        await pagina.evaluate((generoElegido) => {
          document.getElementById('playBtn')?.click();
          window.setAutoComposerEnabled?.(true);
          window.setAutoComposerGenre(generoElegido, { apply: true });
          window.state.autoComposerGenreManualLock = true;
        }, genero);
        if (!instalado) { console.log(`${genero}: sin triggerRealDrumSample`); continue; }
        await new Promise((resolver) => setTimeout(resolver, 1500));
        await pagina.evaluate(instalarTomasDeNivel);
        await new Promise((resolver) => setTimeout(resolver, segundos * 1000));
        const golpes = await pagina.evaluate(() => window.__golpesDeBateria || []);
        const pedidas = await pagina.evaluate(() => window.__pedidasDeBateria || []);
        const niveles = await pagina.evaluate(() => window.__nivelesDeBateria || null);
        const archivo = path.join(carpetaDeSalida, `${genero}.json`);
        fs.writeFileSync(archivo, JSON.stringify({ genero, segundos, semilla, niveles,
          columnas: ['sonido', 'fuerza', 'cuando', 'fader', 'compas', 'seccion', 'fase', 'cancion', 'bpm', 'sono'], golpes, pedidas }));
        console.log(`${genero}: ${golpes.length} golpes → ${path.relative(RAIZ, archivo)}`);
      } catch (error) {
        console.log(`${genero}: ERROR ${error.message}`);
      } finally {
        await pagina.close().catch(() => {});
      }
    }
  } finally {
    await navegador.close().catch(() => {});
    servidor.close();
  }
})();

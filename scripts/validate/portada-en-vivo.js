#!/usr/bin/env node
/**
 * GUARDIÁN EN VIVO DE LA PORTADA: los tres atajos bajo el play existen y abren lo suyo.
 *
 * PLAN-LA-REHOSTIA F1·T1 (2026-10-14). La portada promete tres cosas a un toque —🎨 Estilo, 📲 Invita y
 * 👁 Mira— que no abren nada nuevo: llevan a la columna de estilos, al panel del Mando (QR y enlaces de
 * conjunto, mando-nube.js) y al escenario a pantalla completa sin mandos. Son atajos a cosas de otros
 * archivos, así que se rompen sin que nadie toque la portada: un id que cambia en mando-nube y el botón
 * «Invita» pulsa al vacío. Esto abre la app de verdad (puppeteer) y pulsa cada uno.
 *
 * El Mando se apunta a un relé muerto (?relenube=ws://127.0.0.1:9): abrir el panel crea una sala, y una
 * prueba no debe crearla en el relé de Cloudflare.
 *
 * La otra mitad de la vara del plan —cuánto tarda en sonar la primera nota— es otra sonda, más lenta:
 *   npm run sonda:primer-play -- --raiz=web-deploy --red=4g --tarjeta=flamenco
 *
 * Segunda parte, el MODO DEMO (T3, src/ui/demo-de-portada.js) con la cadencia a 8 s: el primer estilo de
 * la lista suena al pulsar ▶ (el play no lo vuelve a sortear), rota techno → flamenco → jazz, y cuando una
 * persona elige otro estilo, ese suena y el demo no lo pisa mientras la pantalla no lleve un rato quieta.
 *
 * Y el ▶ en «Aleatorio»: suena el estilo sorteado (el play del AutoDJ llegó a sortear otro) y sin bloqueo.
 *
 * Tercera parte, 💾 GUARDA ESTO (F2, src/ui/guarda-esto.js): tras sonar, el botón se enciende y deja UN
 * .zip con el WAV de lo que sonó (con señal, no silencio), la carátula PNG y el .txt con el enlace; y ese
 * enlace, abierto en otra página, suena el mismo estilo, la misma canción y la misma cara.
 *
 * Uso: node scripts/validate/portada-en-vivo.js      (~90 s; sale con código 1 si algo falla)
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { abrirMotorEnVivo } = require('../lib/sonda-en-vivo');

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

async function principal() {
  const { pagina, cerrar } = await abrirMotorEnVivo({
    consulta: 'relenube=ws://127.0.0.1:9',
    antesDeCargar: (paginaNueva) => paginaNueva.setViewport({ width: 1366, height: 820 }),
  });
  const fallos = [];
  let cancionGuardada = null;
  const comprobar = (condicion, texto) => {
    console.log(`  ${condicion ? '✓' : '✗'} ${texto}`);
    if (!condicion) fallos.push(texto);
  };
  try {
    const visibles = await pagina.evaluate(() => Object.fromEntries(['smAtajoEstilo', 'smAtajoInvita', 'smAtajoMira'].map((id) => {
      const boton = document.getElementById(id);
      return [id, Boolean(boton && boton.offsetParent !== null)];
    })));
    comprobar(visibles.smAtajoEstilo, '🎨 Estilo está bajo el play');
    comprobar(visibles.smAtajoInvita, '📲 Invita está bajo el play (con el Mando disponible)');
    comprobar(visibles.smAtajoMira, '👁 Mira está bajo el play');

    await pagina.click('#smAtajoEstilo');
    await esperar(1200);
    const estilos = await pagina.evaluate(() => {
      const pregunta = document.querySelector('.sm-pregunta');
      const caja = pregunta ? pregunta.getBoundingClientRect() : null;
      return {
        enPantalla: Boolean(caja && caja.top >= -4 && caja.top < window.innerHeight * 0.5),
        foco: Boolean(document.activeElement && document.activeElement.classList.contains('sm-tarjeta')),
      };
    });
    comprobar(estilos.enPantalla && estilos.foco, 'Estilo lleva a «Elige un estilo» con el foco en la primera tarjeta');

    await pagina.click('#smAtajoInvita');
    await esperar(800);
    const invita = await pagina.evaluate(() => {
      const panel = document.getElementById('mandoPanelNube');
      return {
        abierto: Boolean(panel && getComputedStyle(panel).display !== 'none'),
        qr: Boolean(document.getElementById('mandoQr')),
      };
    });
    comprobar(invita.abierto && invita.qr, 'Invita abre el panel del Mando con su QR');
    await pagina.click('#smAtajoInvita');   // y lo vuelve a cerrar, para no tapar lo siguiente
    await esperar(300);

    await pagina.click('#smAtajoMira');
    await esperar(800);
    const mirando = await pagina.evaluate(() => {
      const escenario = document.querySelector('.sm-escenario');
      const mandos = document.querySelector('.sm-mando');
      return {
        clase: Boolean(escenario && escenario.classList.contains('sm-solo-mirar')),
        sinMandos: Boolean(mandos && getComputedStyle(mandos).display === 'none'),
      };
    });
    comprobar(mirando.clase && mirando.sinMandos, 'Mira deja solo la imagen (sin mandos)');
    await pagina.evaluate(() => {
      const escenario = document.querySelector('.sm-escenario');
      escenario.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await esperar(600);
    const vuelto = await pagina.evaluate(() => {
      const escenario = document.querySelector('.sm-escenario');
      return Boolean(escenario && !escenario.classList.contains('sm-solo-mirar')
        && !(document.fullscreenElement || document.webkitFullscreenElement));
    });
    comprobar(vuelto, 'un toque en la imagen devuelve la portada');

    // El ▶ en «Aleatorio»: suena el estilo que sorteó (el play del AutoDJ volvía a sortear) y sin bloqueo
    // (si no, la rotación de estilos se para). Se fija solo el PRIMER sorteo: uno segundo sacaría otro.
    await pagina.evaluate(() => {
      const sorteoOriginal = window.resolveAutoComposerGenre;
      let yaSorteado = false;
      window.resolveAutoComposerGenre = (clave) => {
        if (clave !== 'auto' || yaSorteado) return sorteoOriginal(clave);
        yaSorteado = true;
        return 'celtic';
      };
    });
    await pagina.click('#smPlay');
    await esperar(12000);   // la espera de bancos tiene tope de 8 s
    const tras = await pagina.evaluate(() => ({
      genero: window.state.autoComposerGenre, bloqueo: window.state.autoComposerGenreManualLock, sonando: window.state.playing,
    }));
    comprobar(tras.sonando && tras.genero === 'celtic' && !tras.bloqueo,
      `▶ en «Aleatorio» suena lo sorteado y la rotación sigue libre (${tras.genero}${tras.bloqueo ? ', CON bloqueo' : ''}${tras.sonando ? '' : ', sin sonar'})`);
    cancionGuardada = await comprobarGuardaEsto(pagina, comprobar);
  } finally {
    await cerrar();
  }
  if (cancionGuardada) await comprobarElEnlaceGuardado(cancionGuardada, comprobar);
  await comprobarElDemo(comprobar);
  if (fallos.length) {
    console.log(`\n✗ portada: ${fallos.length} comprobación(es) en rojo`);
    process.exit(1);
  }
  console.log('\n✓ portada: los tres atajos abren lo suyo, «Guarda esto» guarda la canción y el demo rota sin pisar a nadie');
}

/** Pulsa 💾 y abre el .zip que baja: WAV con señal, PNG, y el .txt con el enlace. Devuelve lo que sonaba. */
async function comprobarGuardaEsto(pagina, comprobar) {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'guarda-esto-'));
  try {
    const sesionCdp = await pagina.createCDPSession();
    await sesionCdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: carpeta });
    const encendido = await pagina.evaluate(() => !document.getElementById('smGuardaEsto').disabled);
    comprobar(encendido, '💾 Guarda esto se enciende al sonar');
    const sonaba = await pagina.evaluate(() => ({
      genero: window.state.autoComposerGenre,
      cancion: Number(window.state.autoComposerSongCounter) || 0,
      cara: window.getActiveSongRecipe?.()?.name || null,
    }));
    await pagina.click('#smGuardaEsto');
    let zip = null;
    for (let intento = 0; intento < 20 && !zip; intento += 1) {
      await esperar(500);
      zip = fs.readdirSync(carpeta).find((nombre) => nombre.endsWith('.zip')) || null;
    }
    comprobar(Boolean(zip) && zip.startsWith(`ravero-${sonaba.genero}-n${sonaba.cancion}-`), `💾 baja un solo .zip con el estilo y la canción en el nombre (${zip || 'nada'})`);
    if (!zip) return null;
    const rutaZip = path.join(carpeta, zip);
    const listado = execFileSync('unzip', ['-l', rutaZip], { encoding: 'utf8' });
    const tamano = (extension) => {
      const fila = listado.split('\n').find((linea) => linea.trim().endsWith(extension));
      return fila ? Number(fila.trim().split(/\s+/)[0]) : 0;
    };
    const wav = execFileSync('unzip', ['-p', rutaZip, '*.wav'], { maxBuffer: 64 * 1024 * 1024 });
    const segundos = wav.length > 44 ? (wav.length - 44) / (wav.readUInt32LE(24) * 4) : 0;
    let pico = 0;
    for (let posicion = 44; posicion + 1 < wav.length; posicion += 2) pico = Math.max(pico, Math.abs(wav.readInt16LE(posicion)));
    comprobar(segundos >= 8 && pico > 300, `💾 el WAV trae lo que sonó (${segundos.toFixed(1)} s, pico ${pico})`);
    comprobar(tamano('.png') >= 10000, `💾 trae la carátula PNG (${tamano('.png')} bytes)`);
    const nota = execFileSync('unzip', ['-p', rutaZip, '*.txt'], { encoding: 'utf8' });
    const enlace = (nota.match(/https?:\/\/\S+/) || [])[0] || '';
    const consulta = enlace ? new URL(enlace).searchParams : new URLSearchParams('');
    comprobar(consulta.get('g') === sonaba.genero && Number(consulta.get('n')) === sonaba.cancion, `💾 el .txt lleva el enlace de esa canción (${enlace || 'sin enlace'})`);
    return enlace ? { ...sonaba, consulta: consulta.toString() } : null;
  } finally {
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
}

/** El enlace guardado, abierto en otra página y con ▶: el mismo estilo, la misma canción y la misma cara. */
async function comprobarElEnlaceGuardado(cancionGuardada, comprobar) {
  const { pagina, cerrar } = await abrirMotorEnVivo({
    consulta: `${cancionGuardada.consulta}&relenube=ws://127.0.0.1:9`,
    antesDeCargar: async (paginaNueva) => {
      await paginaNueva.setViewport({ width: 1366, height: 820 });
      await paginaNueva.evaluateOnNewDocument(() => { try { sessionStorage.setItem('NGM_AUDIO_TIER_RELOADED', '1'); } catch (_error) { /* sin almacenamiento */ } });
    },
  });
  try {
    await pagina.click('#smPlay');
    await esperar(12000);
    const suena = await pagina.evaluate(() => ({
      sonando: window.state.playing,
      genero: window.state.autoComposerGenre,
      cancion: Number(window.state.autoComposerSongCounter) || 0,
      cara: window.getActiveSongRecipe?.()?.name || null,
    }));
    comprobar(suena.sonando && suena.genero === cancionGuardada.genero && suena.cancion === cancionGuardada.cancion && suena.cara === cancionGuardada.cara,
      `💾 el enlace guardado suena lo mismo en otra página (${suena.genero} n${suena.cancion} «${suena.cara}» frente a ${cancionGuardada.genero} n${cancionGuardada.cancion} «${cancionGuardada.cara}»)`);
  } finally {
    await cerrar();
  }
}

async function comprobarElDemo(comprobar) {
  const { pagina, cerrar } = await abrirMotorEnVivo({
    consulta: 'demo&democada=8&relenube=ws://127.0.0.1:9',
    antesDeCargar: async (paginaNueva) => {
      await paginaNueva.setViewport({ width: 1366, height: 820 });
      // Bajo carga el gobernador de audio recarga la página una vez: aquí se mide la portada, no él.
      await paginaNueva.evaluateOnNewDocument(() => { try { sessionStorage.setItem('NGM_AUDIO_TIER_RELOADED', '1'); } catch (_error) { /* sin almacenamiento */ } });
    },
  });
  const generoQueSuena = () => pagina.evaluate(() => (window.state.playing ? window.state.autoComposerGenre : 'parado'));
  const encolado = () => pagina.evaluate(() => window.state.autoComposerPendingGenre || '');
  try {
    comprobar(await pagina.evaluate(() => window.state.autoComposerGenre) === 'techno', 'demo: techno elegido antes del ▶');
    await pagina.click('#smPlay');
    const sonados = [];
    for (let segundo = 0; segundo < 60 && sonados.length < 3; segundo += 1) {
      await esperar(1000);
      const genero = await generoQueSuena();
      if (genero !== 'parado' && sonados[sonados.length - 1] !== genero) sonados.push(genero);
    }
    comprobar(sonados.join(' → ') === 'techno → flamenco → jazz', `demo: rota techno → flamenco → jazz (sonó ${sonados.join(' → ') || 'nada'})`);
    await pagina.click('.sm-tarjeta[data-genero="reggae"]');
    // Lo elegido debe llegar a sonar, y el demo no puede apartarlo antes de los 8 s de pantalla quieta.
    let sonoReggae = false;
    let apartadoAlSegundo = null;
    for (let segundo = 1; segundo <= 20 && apartadoAlSegundo === null; segundo += 1) {
      await esperar(1000);
      const genero = await generoQueSuena();
      if (genero === 'reggae') sonoReggae = true;
      if (sonoReggae && (genero !== 'reggae' || await encolado())) apartadoAlSegundo = segundo;
    }
    comprobar(sonoReggae && (apartadoAlSegundo === null || apartadoAlSegundo >= 8),
      `demo: si alguien elige reggae, suena reggae y el demo espera a la pantalla quieta (${sonoReggae ? `apartado a los ${apartadoAlSegundo === null ? '>20' : apartadoAlSegundo} s` : 'no llegó a sonar'})`);
  } finally {
    await cerrar();
  }
}

principal().catch((error) => { console.error(error); process.exit(1); });

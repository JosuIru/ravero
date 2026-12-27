#!/usr/bin/env node
/**
 * EL PRIMER PLAY — ¿cómo suena Ravero los primeros segundos para quien lo abre por primera vez? (2026-10-13)
 * ================================================================================================
 * Paso 5 de enfocar (PLAN-LA-REHOSTIA F1·T2, «arranque garantizado»). Un desconocido abre la portada con la
 * caché vacía y pulsa ▶. Cuando el banco de un instrumento aún no ha llegado, la nota no calla: suena un sinte
 * APROXIMADO (`FALLBACK-SYNTH`, trigger-one-shot) mientras el banco baja. En localhost eso dura un parpadeo; en
 * el hosting real, con 4G, puede ser la primera impresión entera.
 *
 * Mide, desde el clic en el ▶ de la portada (#smPlay, sin fijar género: lo que haría cualquiera):
 *   · ms hasta la primera nota que suena;
 *   · por ruta (banco real `sample`, sinte de diseño `SYNTH`, sinte sustituto `FALLBACK-SYNTH`) cuántas notas
 *     en cada tramo de 4 s, y qué bancos faltaban;
 *   · cuándo sonó la ÚLTIMA nota sustituta (desde ahí, la canción ya suena como debe);
 *   · qué precargas de bancos se lanzaron y en qué segundo quedó USABLE cada banco;
 *   · la BATERÍA: cuándo se enciende la real y cuántos golpes sonaron con muestra o cayeron a la sintética
 *     porque su pieza aún no había llegado;
 *   · qué ocupa la RED tras el clic (MB por banco/kit/modelo y cuándo terminó su última descarga).
 *
 * Perfil de navegador nuevo en cada pasada (caché vacía de verdad). La red se estrangula con CDP:
 *   node scripts/eval/primer-play.js                 # localhost tal cual
 *   node scripts/eval/primer-play.js --red=4g        # 9 Mbit/s, 170 ms de latencia
 *   node scripts/eval/primer-play.js --red=3g --segundos=60
 *   node scripts/eval/primer-play.js --tarjeta=flamenco --red=4g   # pulsa la tarjeta de un estilo (lo más común)
 *   node scripts/eval/primer-play.js --auto=reggae --red=4g      # el ▶ a secas con el sorteo de «auto» fijado
 *   node scripts/eval/primer-play.js --raiz=web-deploy …          # lo que sirve el hosting: bancos comprimidos
 *   node scripts/eval/primer-play.js --quien=guitar-spanish …     # pila de quién pide ese banco (mejor sin --raiz: líneas de src/)
 *   node scripts/eval/primer-play.js --knobs='{"PRECARGA_BANCO_QUE_SUENA_PRIMERO":false}' …   # A/B: knobs antes de cargar
 *     (OJO: el repo sirve los bancos sin comprimir —guitarra flamenca 19 MB frente a 5, piano 64 frente a 28—,
 *     así que sin --raiz=web-deploy la red estrangulada exagera)
 * Pesada (Chrome entero): con flock + nice, de una en una.
 */
'use strict';
const { abrirMotorEnVivo } = require('../lib/sonda-en-vivo');

const valor = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const REDES = {
  local: null,
  '4g': { latency: 170, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 },
  '3g': { latency: 300, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (0.75 * 1024 * 1024) / 8 },
};
const RED = valor('red', 'local');
const SEGUNDOS = Math.max(10, Number(valor('segundos', '40')) || 40);
const TRAMO_S = 4;
const RAIZ = valor('raiz', '');          // --raiz=web-deploy sirve lo que recibe el oyente (bancos comprimidos)
const TARJETA = valor('tarjeta', '');   // --tarjeta=flamenco pulsa la tarjeta de ese estilo en vez del ▶
const GENERO_DEL_SORTEO = valor('auto', '');   // --auto=reggae: el ▶ a secas sortea el género; así se fija
const KNOBS = JSON.parse(valor('knobs', '{}'));
const BANCO_QUIEN = valor('quien', '');   // --quien=guitar-spanish: pila de quién pide ese banco   // --knobs='{"X":false}': se ponen en window antes del primer script
const esperar = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));

// Dentro de la página: la traza de voces tiene tope de 240 entradas; se vacía cada 100 ms a un registro con hora.
function instalarEspia() {
  window.__traceVoices = true;
  window.__voiceTrace = [];
  // Bajo carga (nice 19, dos núcleos) el gobernador de audio cree que el aparato se ahoga y RECARGA la
  // página a los pocos segundos: la sonda perdía el marco («detached Frame»). Su guarda de una recarga por
  // sesión, puesta de antemano, lo impide; lo que se mide es la red, no el gobernador.
  try { sessionStorage.setItem('NGM_AUDIO_TIER_RELOADED', '1'); } catch (_error) { /* sin almacenamiento: se mide igual */ }
  window.__primerPlay = { notas: [], clic: null, bancos: {}, precargas: [], golpes: [], bateriaRealDesde: null };
  // La batería no pasa por la traza de voces: se envuelve el disparo de muestra real (devuelve false si la
  // pieza no está cargada y suena la sintética) y se apunta cuándo se enciende la batería real.
  let disparoOriginal = null;
  const disparoEspiado = function (...argumentos) {
    const sono = disparoOriginal ? disparoOriginal.apply(this, argumentos) : false;
    window.__primerPlay.golpes.push({ t: performance.now(), real: Boolean(sono), pieza: String(argumentos[0] || '') });
    return sono;
  };
  Object.defineProperty(window, 'triggerRealDrumSample', { configurable: true, get: () => disparoEspiado, set: (funcion) => { disparoOriginal = funcion; } });
  const logOriginal = console.log;
  console.log = function (...argumentos) {
    const texto = String(argumentos[0] || '');
    if (texto.includes('Precargando') || texto.includes('Precarga cancelada')) window.__primerPlay.precargas.push({ t: performance.now(), texto });
    return logOriginal.apply(this, argumentos);
  };
  // Cada carga de banco que se pide: en qué segundo, de qué tipo (global = el banco PRINCIPAL, que se activa
  // entero; cobertura o completa = la cola de precarga) y, con --quien=<banco>, la pila de quién la pidió.
  window.__primerPlay.cargas = [];
  let cargaEnvuelta = false;
  function envolverLasCargas() {
    if (cargaEnvuelta || typeof window.loadRealInstrumentSamplerBank !== 'function') return;
    cargaEnvuelta = true;
    const cargaOriginal = window.loadRealInstrumentSamplerBank;
    window.loadRealInstrumentSamplerBank = function (bancoPedido, spec, autoSwitchPreset = true, commitGlobals = true, opcionesDeCarga = {}) {
      const banco = String(bancoPedido || '');
      const tipo = commitGlobals ? 'global' : (opcionesDeCarga && opcionesDeCarga.soloCobertura ? 'cobertura' : 'completa');
      const pila = window.__bancoQuien && banco.includes(window.__bancoQuien) ? String(new Error().stack || '').split('\n').slice(2, 9).join(' ← ') : '';
      window.__primerPlay.cargas.push({ t: performance.now(), banco, tipo, pila });
      return cargaOriginal.apply(this, arguments);
    };
    // El banco PRINCIPAL (el del panel de instrumento): se activa entero y aborta al anterior.
    const principalOriginal = window.loadInstrumentSamplerBank;
    if (typeof principalOriginal === 'function') {
      window.loadInstrumentSamplerBank = function (bancoPedido) {
        const banco = String(bancoPedido || '');
        const pila = window.__bancoQuien && banco.includes(window.__bancoQuien) ? String(new Error().stack || '').split('\n').slice(2, 9).join(' ← ') : '';
        window.__primerPlay.cargas.push({ t: performance.now(), banco, tipo: 'principal', pila });
        return principalOriginal.apply(this, arguments);
      };
    }
    // La pila de la carga es asíncrona y se corta en la cola: la de la TANDA de precarga dice quién la pidió.
    const precargaOriginal = window.preloadInstrumentBanks;
    if (typeof precargaOriginal === 'function') {
      window.preloadInstrumentBanks = function (bancosPedidos) {
        const lista = Array.isArray(bancosPedidos) ? bancosPedidos.map(String) : [];
        if (window.__bancoQuien && lista.some((banco) => banco.includes(window.__bancoQuien))) {
          const pila = String(new Error().stack || '').split('\n').slice(2, 9).join(' ← ');
          window.__primerPlay.cargas.push({ t: performance.now(), banco: `tanda [${lista.join(', ')}]`, tipo: 'tanda', pila });
        }
        return precargaOriginal.apply(this, arguments);
      };
    }
  }
  setInterval(() => {
    envolverLasCargas();
    const ahora = performance.now();
    if (window.__primerPlay.bateriaRealDesde === null && window.state && window.state.realDrumsEnabled === true) window.__primerPlay.bateriaRealDesde = ahora;
    // Cuándo queda USABLE cada banco (el cargador lo mete en la caché solo con TODAS sus muestras ya bajadas).
    try {
      for (const clave of loadedRealInstrumentBanks.keys()) if (!(clave in window.__primerPlay.bancos)) window.__primerPlay.bancos[clave] = ahora;
    } catch (fallo) { /* antes de que exista la caché */ }
    for (const entrada of window.__voiceTrace) {
      if (!entrada || !/^(sample|SYNTH|FALLBACK-SYNTH)$/.test(entrada.ruta)) continue;
      window.__primerPlay.notas.push({ t: ahora, ruta: entrada.ruta, pista: entrada.track || '', banco: entrada.banco || entrada.bancoPedido || '' });
    }
    window.__voiceTrace.length = 0;
  }, 100);
}

// Qué ocupa la red: cada descarga terminada, agrupada por familia (banco, kit, modelo, código…).
function familiaDeLaDescarga(url) {
  const ruta = decodeURIComponent(String(url).replace(/^https?:\/\/[^/]+\//, '').split('?')[0]);
  const banco = ruta.match(/^assets\/multisamples\/ready-lite\/([^/]+)\//);
  if (banco) return `banco ${banco[1]}`;
  const carpeta = ruta.split('/').slice(0, 2).join('/');
  if (/\.(js|css|html)$/.test(ruta)) return `código ${ruta.split('/')[0]}`;
  return carpeta;
}

async function principal() {
  if (!(RED in REDES)) throw new Error(`--red=${RED} no existe (local, 4g, 3g)`);
  const descargas = [];   // { url, bytes, fin (s de reloj de la sonda) }
  const peticiones = new Map();
  const motor = await abrirMotorEnVivo({
    raiz: RAIZ || undefined,
    antesDeCargar: async (pagina) => {
      await pagina.setViewport({ width: 1366, height: 820 });   // escritorio: a 800 px la app se pone en modo móvil
      const sesionCdp = await pagina.target().createCDPSession();
      await sesionCdp.send('Network.enable');
      if (REDES[RED]) await sesionCdp.send('Network.emulateNetworkConditions', { offline: false, ...REDES[RED] });
      sesionCdp.on('Network.requestWillBeSent', (evento) => peticiones.set(evento.requestId, evento.request.url));
      sesionCdp.on('Network.loadingFinished', (evento) => {
        descargas.push({ url: peticiones.get(evento.requestId) || '', bytes: evento.encodedDataLength, fin: Date.now() });
      });
      await pagina.evaluateOnNewDocument(instalarEspia);
      await pagina.evaluateOnNewDocument((knobs) => Object.assign(window, knobs), KNOBS);
      if (BANCO_QUIEN) await pagina.evaluateOnNewDocument((banco) => { window.__bancoQuien = banco; }, BANCO_QUIEN);
    },
  });
  const { pagina, cerrar } = motor;
  try {
    const hayPortada = await pagina.evaluate(() => Boolean(document.getElementById('smPlay')));
    if (!hayPortada) throw new Error('no hay ▶ de portada (#smPlay)');
    if (GENERO_DEL_SORTEO) {
      await pagina.evaluate((genero) => {
        // Solo el PRIMER sorteo: si algo vuelve a sortear al arrancar (el play del AutoDJ releía el selector
        // «Aleatorio»), sonará otro género y la cabecera del informe lo delata.
        const sorteoOriginal = window.resolveAutoComposerGenre;
        let yaSorteado = false;
        window.resolveAutoComposerGenre = (clave) => {
          if (clave !== 'auto' || yaSorteado) return sorteoOriginal(clave);
          yaSorteado = true;
          return genero;
        };
      }, GENERO_DEL_SORTEO);
    }
    await pagina.evaluate(() => { window.__primerPlay.clic = performance.now(); });
    const horaDelClic = Date.now();
    if (TARJETA) await pagina.click(`.sm-tarjeta[data-genero="${TARJETA}"]`);
    else await pagina.click('#smPlay');
    await esperar(SEGUNDOS * 1000);
    const datos = await pagina.evaluate(() => ({ ...window.__primerPlay, genero: (window.state || {}).autoComposerGenre, cara: ((window.state || {}).autoComposerSongRecipe || {}).name || '?', sonando: Boolean((window.state || {}).playing) }));
    const notas = datos.notas.map((nota) => ({ ...nota, s: (nota.t - datos.clic) / 1000 }));
    console.log(`\nPRIMER PLAY · ${RAIZ || 'repo'} · red ${RED} · ${SEGUNDOS} s · género «${datos.genero}» · cara «${datos.cara}» · ${datos.sonando ? 'sonando' : 'NO suena'}${Object.keys(KNOBS).length ? ` · knobs ${JSON.stringify(KNOBS)}` : ''}`);
    if (!notas.length) { console.log('  ni una nota en toda la ventana'); return; }
    console.log(`  primera nota a los ${notas[0].s.toFixed(1)} s del clic (${notas[0].ruta}, ${notas[0].pista})`);
    const sustitutas = notas.filter((nota) => nota.ruta === 'FALLBACK-SYNTH');
    console.log(`  notas: ${notas.length} · banco real ${notas.filter((nota) => nota.ruta === 'sample').length} · sinte de diseño ${notas.filter((nota) => nota.ruta === 'SYNTH').length} · SUSTITUTAS ${sustitutas.length}`);
    if (sustitutas.length) {
      console.log(`  última sustituta a los ${sustitutas[sustitutas.length - 1].s.toFixed(1)} s`);
      const porBanco = {};
      for (const nota of sustitutas) porBanco[`${nota.pista}→${nota.banco}`] = (porBanco[`${nota.pista}→${nota.banco}`] || 0) + 1;
      console.log('  faltaban: ' + Object.entries(porBanco).sort((filaA, filaB) => filaB[1] - filaA[1]).map(([clave, veces]) => `${clave} ×${veces}`).join(' · '));
    }
    // El sinte de DISEÑO por pista y tramo (2026-10-22): en rock el bajo sonaba sub sintético 20 s y la cuenta global no
    // decía de quién era; un banco que llega tarde y el sinte que el género quiere se cuentan igual sin esto.
    const deDiseno = notas.filter((nota) => nota.ruta === 'SYNTH');
    if (deDiseno.length) {
      const porPista = {};
      for (const nota of deDiseno) {
        const fila = (porPista[nota.pista || '?'] = porPista[nota.pista || '?'] || { veces: 0, desde: nota.s, hasta: nota.s });
        fila.veces += 1; fila.hasta = nota.s;
      }
      console.log('  sinte de diseño por pista: ' + Object.entries(porPista).sort((filaA, filaB) => filaB[1].veces - filaA[1].veces)
        .map(([pista, fila]) => `${pista} ×${fila.veces} (${fila.desde.toFixed(0)}-${fila.hasta.toFixed(0)} s)`).join(' · '));
    }
    for (const carga of (datos.cargas || []).filter((fila) => fila.t >= datos.clic - 1000)) {
      console.log(`  ${((carga.t - datos.clic) / 1000).toFixed(1).padStart(5)} s  pide ${carga.tipo.padEnd(9)} ${carga.banco}${carga.pila ? `\n           ${carga.pila}` : ''}`);
    }
    for (const precarga of datos.precargas) console.log(`  ${((precarga.t - datos.clic) / 1000).toFixed(1).padStart(5)} s  ${precarga.texto.replace('[Instrument Cache] ', '')}`);
    const llegadas = Object.entries(datos.bancos).map(([clave, hora]) => [clave, (hora - datos.clic) / 1000]).sort((filaA, filaB) => filaA[1] - filaB[1]);
    console.log('  bancos usables: ' + (llegadas.map(([clave, segundos]) => `${clave} ${segundos.toFixed(1)} s`).join(' · ') || 'ninguno'));
    const porFamilia = new Map();
    for (const descarga of descargas) {
      const familia = familiaDeLaDescarga(descarga.url);
      const fila = porFamilia.get(familia) || { bytes: 0, antesDelClic: 0, ultima: -Infinity };
      fila.bytes += descarga.bytes;
      if (descarga.fin < horaDelClic) fila.antesDelClic += descarga.bytes;
      fila.ultima = Math.max(fila.ultima, (descarga.fin - horaDelClic) / 1000);
      porFamilia.set(familia, fila);
    }
    console.log('\n  RED (MB tras el clic · última descarga):');
    [...porFamilia.entries()].sort((filaA, filaB) => (filaB[1].bytes - filaB[1].antesDelClic) - (filaA[1].bytes - filaA[1].antesDelClic)).slice(0, 18)
      .forEach(([familia, fila]) => console.log(`    ${((fila.bytes - fila.antesDelClic) / 1e6).toFixed(2).padStart(6)} MB  ${fila.ultima.toFixed(1).padStart(6)} s  ${familia}${fila.antesDelClic ? `  (+${(fila.antesDelClic / 1e6).toFixed(2)} MB antes del clic)` : ''}`));
    // Línea temporal de la red: MB terminados por familia en cada tramo de 4 s (las 5 familias que más pesan en él).
    console.log('\n  RED por tramo (MB terminados):');
    for (let desde = 0; desde < Math.min(SEGUNDOS, 24); desde += TRAMO_S) {
      const delTramo = new Map();
      for (const descarga of descargas) {
        const segundos = (descarga.fin - horaDelClic) / 1000;
        if (segundos < desde || segundos >= desde + TRAMO_S) continue;
        const familia = familiaDeLaDescarga(descarga.url);
        delTramo.set(familia, (delTramo.get(familia) || 0) + descarga.bytes);
      }
      const total = [...delTramo.values()].reduce((suma, bytes) => suma + bytes, 0);
      const principales = [...delTramo.entries()].sort((filaA, filaB) => filaB[1] - filaA[1]).slice(0, 5)
        .map(([familia, bytes]) => `${familia.replace(/^banco /, '')} ${(bytes / 1e6).toFixed(1)}`).join(' · ');
      console.log(`  ${String(desde).padStart(3)}-${String(desde + TRAMO_S).padEnd(3)} s ${(total / 1e6).toFixed(1).padStart(5)} MB  ${principales}`);
    }
    const golpes = datos.golpes.map((golpe) => ({ ...golpe, s: (golpe.t - datos.clic) / 1000 }));
    console.log(`\n  batería real encendida: ${datos.bateriaRealDesde === null ? 'NUNCA en la ventana' : `a los ${((datos.bateriaRealDesde - datos.clic) / 1000).toFixed(1)} s`}`
      + ` · golpes de muestra ${golpes.filter((golpe) => golpe.real).length}, pieza aún sin cargar ${golpes.filter((golpe) => !golpe.real).length}`);
    const sinCargarPorPieza = {};
    for (const golpe of golpes) if (!golpe.real) sinCargarPorPieza[golpe.pieza] = (sinCargarPorPieza[golpe.pieza] || 0) + 1;
    if (Object.keys(sinCargarPorPieza).length) {
      console.log(`  sin cargar, por pieza: ${Object.entries(sinCargarPorPieza).sort((filaA, filaB) => filaB[1] - filaA[1]).map(([pieza, cuantos]) => `${pieza} ×${cuantos}`).join(' · ')}`);
    }
    console.log('\n  tramo     real  diseño  SUSTITUTA   golpes: muestra  sin cargar');
    for (let desde = 0; desde < SEGUNDOS; desde += TRAMO_S) {
      const delTramo = notas.filter((nota) => nota.s >= desde && nota.s < desde + TRAMO_S);
      const cuenta = (ruta) => String(delTramo.filter((nota) => nota.ruta === ruta).length).padStart(5);
      const golpesDelTramo = golpes.filter((golpe) => golpe.s >= desde && golpe.s < desde + TRAMO_S);
      console.log(`  ${String(desde).padStart(3)}-${String(desde + TRAMO_S).padEnd(3)} s ${cuenta('sample')}  ${cuenta('SYNTH')}  ${cuenta('FALLBACK-SYNTH')}`
        + `            ${String(golpesDelTramo.filter((golpe) => golpe.real).length).padStart(5)}  ${String(golpesDelTramo.filter((golpe) => !golpe.real).length).padStart(10)}`);
    }
  } finally {
    await cerrar();
  }
}

principal().catch((fallo) => { console.error(fallo); process.exit(1); });

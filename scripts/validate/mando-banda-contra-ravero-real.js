#!/usr/bin/env node
/**
 * DIRIGIR LA BANDA, CONTRA EL RAVERO REAL (2026-11-18).
 * ====================================================
 * ¿Las órdenes a la banda («calla», «vuelve», «ahora tú») caen en el 1 del compás, callan de verdad y lo devuelven todo?
 * Como mando-taller-contra-ravero-real.js: Chrome headless con el Ravero de verdad → relé real → un mando falso.
 * No se mide audio: el silencio del mezclador hace que el secuenciador deje de PROGRAMAR las notas de la pista, así
 * que se apunta en qué compás cae cada nota que el motor programa (NotasCompartidas) y se mira dónde deja de haberlas.
 *   1. La banda de la canción, con nombre de instrumento; batería y bajo, un músico cada uno; el cajón 🎻 la pinta.
 *   2. «Calla el bajo» a mitad de compás: toca hasta el final de ese compás, y desde el 1 siguiente ni una nota. Vuelve.
 *   3. «Ahora tú»: los que compiten se apartan, la batería no, y vuelven solos a los COMPASES_DE_LA_PALABRA compases.
 *   4. Por el mando: «mira» trae la banda; una orden trae su acuse y la banda cambiada; sin miradas, deja de contar.
 *   5. «Ahora tú» a uno que DESCANSA: entra (lo compone quien lo habría compuesto), y entonces tiene la palabra.
 *   6. «Ahora tú» a la batería, en los géneros de banda: sus ocho compases los escribe SoloDeBateria, con su arco.
 *   7. Canción nueva: todo lo ordenado se suelta. Sin miradas ni órdenes, deja de escuchar las notas.
 *
 * Uso:  node scripts/validate/mando-banda-contra-ravero-real.js [género]     (por defecto funk; ~1 min)
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
const WebSocketCliente = require('ws');

const repo = path.resolve(__dirname, '..', '..');
const RUTA_RELE = path.resolve(repo, '..', 'mando-ravero', 'rele', 'rele.js');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const PUERTO_RELE = Number(process.env.PUERTO_RELE || 8197);
const GENERO = process.argv[2] || 'funk';
const MIME = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};

let fallos = 0;
function comprobar(condicion, mensaje) {
  if (condicion) console.log('  OK  ' + mensaje);
  else { console.error('  FALLA  ' + mensaje); fallos += 1; }
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperarHasta(condicion, ms, paso = 50) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await condicion()) return true;
    await esperar(paso);
  }
  return Boolean(await condicion());
}

function arrancarServidor() {
  const servidor = http.createServer((req, res) => {
    let rel = decodeURIComponent(req.url.split('?')[0]);
    if (rel === '/') rel = '/index.html';
    const archivo = path.join(repo, rel);
    if (!archivo.startsWith(repo) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
      res.writeHead(404); res.end(); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(archivo)] || 'application/octet-stream' });
    fs.createReadStream(archivo).pipe(res);
  });
  return new Promise((r) => servidor.listen(0, '127.0.0.1', () => r(servidor)));
}

function abrirMando() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocketCliente('ws://127.0.0.1:' + PUERTO_RELE);
    const recibidos = [];
    const cliente = {
      ws, recibidos,
      mandar: (mensaje) => ws.send(JSON.stringify(Object.assign({ v: 1 }, mensaje))),
      ultimo: (tipo, filtro) => recibidos.filter((m) => m.tipo === tipo && (!filtro || filtro(m))).pop() || null,
      cuantos: (tipo) => recibidos.filter((m) => m.tipo === tipo).length,
      cerrar: () => { try { ws.close(); } catch (_e) { /* ya cerrado */ } },
    };
    ws.on('message', (buf) => { try { recibidos.push(JSON.parse(buf.toString())); } catch (_e) { /* no es JSON: no es para la sonda */ } });
    ws.on('error', reject);
    ws.on('open', () => {
      ws.send(JSON.stringify({ v: 1, tipo: 'hola', cliente: 'mando', nombre: 'sonda-banda' }));
      resolve(cliente);
    });
  });
}

(async () => {
  const servidor = await arrancarServidor();
  const rele = spawn('node', [RUTA_RELE, String(PUERTO_RELE), '--sin-token'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let logRele = '';
  rele.stdout.on('data', (d) => { logRele += d.toString(); });
  rele.stderr.on('data', (d) => { logRele += d.toString(); });
  let navegador = null;
  let mando = null;
  try {
    comprobar(await esperarHasta(() => logRele.includes('Relé del mando en'), 6000), 'el relé real arranca');
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new', protocolTimeout: 0,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    });
    const pagina = await navegador.newPage();
    const erroresPagina = [];
    pagina.on('pageerror', (e) => erroresPagina.push(e.message));
    await pagina.goto('http://127.0.0.1:' + servidor.address().port + '/index.html?mando=ws://127.0.0.1:' + PUERTO_RELE, { waitUntil: 'networkidle2', timeout: 60000 });
    await esperar(2500);
    comprobar(await esperarHasta(() => logRele.includes('+ ravero conectado'), 6000), 'el Ravero real abre su socket contra el relé');
    mando = await abrirMando();
    await esperarHasta(() => logRele.includes('+ mando conectado'), 6000);
    comprobar(await pagina.evaluate(() => Boolean(window.DirigirLaBanda && window.DirigirLaBanda.cajon && window.MandoMovil.extensiones.banda)), 'cargan el módulo, su cajón y la extensión del mando');
    comprobar(await pagina.evaluate(() => window.DirigirLaBanda.estado().despierta === false), 'antes de que nadie mire, no escucha las notas');

    console.log('LA BANDA A LA VISTA (' + GENERO + '):');
    await pagina.evaluate(async (genero) => {
      window.setAutoComposerGenre(genero, { apply: true });
      window.setAutoComposerEnabled(true);
      await new Promise((r) => setTimeout(r, 4000));
      const cajon = document.getElementById('smCajonBanda');
      if (cajon) { cajon.open = true; cajon.dispatchEvent(new Event('toggle')); }
      // En qué compás cae cada nota que el motor programa (un oyente que solo mira: la nota suena igual).
      const compartidas = window.NotasCompartidas;
      window.__notasDeLaSonda = [];
      compartidas.escuchar({
        nota: (midi, tiempo, duracion, velocidad, opciones) => { window.__notasDeLaSonda.push({ pista: String((opciones && (opciones.trackId || opciones.track)) || ''), compas: compartidas.compasDeTiempo(tiempo) }); return false; },
        golpe: (pista, tiempo) => { window.__notasDeLaSonda.push({ pista, compas: compartidas.compasDeTiempo(tiempo) }); return false; },
      });
    }, GENERO);
    await esperar(8000);
    // HASTA QUE ENTRE EL BAJO (12-07). La banda enseña a batería y bajo cuando los ha oído (no están en la plantilla del
    // género), y la cara que le toca a la sonda (jazz-funk) abre varios compases sin bajo: a los 8 s aún no había sonado y
    // toda la parte de «calla y vuelve» fallaba sin que hubiera nada roto. Se espera a su primera nota, con tope.
    for (let intento = 0; intento < 45; intento += 1) {
      if (await pagina.evaluate(() => window.DirigirLaBanda.estado().musicos.some((musico) => musico.id === 'bajo' && musico.suena))) break;
      await esperar(1000);
    }
    const banda = await pagina.evaluate(() => window.DirigirLaBanda.estado());
    console.log('      ' + banda.musicos.map((m) => `${m.emoji} ${m.nombre} [${m.id}]${m.suena ? ' ♪' : m.descansa ? ' (descansa)' : ''}`).join(' · '));
    const filas = await pagina.evaluate(() => document.querySelectorAll('#smHuecoBanda .cb-musico').length);
    comprobar(banda.musicos.length >= 3 && filas === banda.musicos.length, `el cajón 🎻 pinta una fila por músico (${filas})`);
    comprobar(banda.musicos.filter((m) => m.id === 'bateria').length === 1 && banda.musicos.filter((m) => m.id === 'bajo').length === 1, 'batería y bajo son un músico cada uno');
    comprobar(banda.musicos.some((m) => m.id === 'bateria' && m.suena), 'la batería suena');

    console.log('CALLA Y VUELVE:');
    const callar = await pagina.evaluate(async () => {
      const compartidas = window.NotasCompartidas;
      const esBajo = (nota) => /bass|sub|808/.test(nota.pista);
      // Al principio del compás: «en el 1 siguiente» se distingue de «ya», y el secuenciador (que va hasta un segundo
      // por delante de lo que se oye) aún no ha programado el compás siguiente. Una orden dada en el último tiempo de un
      // compás puede caer un compás más tarde: es el precio de no cortar notas ya programadas.
      const alPrincipioDelCompas = async () => { while ((compartidas.compasDeTiempo(window.audioCtx.currentTime) % 1) > 0.3) await new Promise((r) => setTimeout(r, 10)); };
      await alPrincipioDelCompas();
      const pedidoEn = compartidas.compasDeTiempo(window.audioCtx.currentTime);
      const respuesta = window.DirigirLaBanda.ordenar('bajo', 'calla');
      await new Promise((r) => setTimeout(r, 9000));
      const callado = window.DirigirLaBanda.estado().musicos.find((m) => m.id === 'bajo');
      await alPrincipioDelCompas();
      const vueltaPedidaEn = compartidas.compasDeTiempo(window.audioCtx.currentTime);
      window.DirigirLaBanda.ordenar('bajo', 'vuelve');
      await new Promise((r) => setTimeout(r, 7000));
      const delBajo = window.__notasDeLaSonda.filter(esBajo).map((nota) => nota.compas);
      const primerCompasCallado = Math.floor(pedidoEn) + 1;
      const primerCompasDeVuelta = Math.floor(vueltaPedidaEn) + 1;
      const margen = 0.001;
      const antes = delBajo.filter((compas) => compas < primerCompasCallado - margen);
      return {
        respuesta, pedidoEn, vueltaPedidaEn, callado,
        notasAntes: antes.length, ultimaAntes: antes.length ? Math.max(...antes) : null,
        // El final de la ventana, con el margen del groove: la primera nota de la vuelta puede ir unas milésimas adelantada (un
        // 3 % de compás, ~60 ms) y no es una nota «en silencio» (daba un fallo suelto una de cada tres pasadas).
        notasEnSilencio: delBajo.filter((compas) => compas >= primerCompasCallado - margen && compas < primerCompasDeVuelta - 0.03).length,
        primeraDeVuelta: delBajo.find((compas) => compas >= primerCompasDeVuelta - margen) ?? null,
        golpesDeBateriaEnSilencio: window.__notasDeLaSonda.filter((nota) => /kick|snare|hihat/.test(nota.pista) && nota.compas >= primerCompasCallado && nota.compas < primerCompasDeVuelta - 1).length,
        calladasAqui: window.DirigirLaBanda.estado().calladasAqui,
      };
    });
    comprobar(callar.respuesta.ok && callar.notasAntes > 0, `el bajo tocaba (${callar.notasAntes} notas); se le pide callar en el compás ${callar.pedidoEn.toFixed(2)}`);
    comprobar(callar.ultimaAntes !== null && callar.ultimaAntes > callar.pedidoEn, `sigue tocando hasta el final de ese compás (última nota en ${callar.ultimaAntes && callar.ultimaAntes.toFixed(2)})`);
    comprobar(callar.notasEnSilencio === 0, `desde el 1 siguiente no programa ni una nota (${callar.notasEnSilencio})`);
    comprobar(callar.golpesDeBateriaEnSilencio > 8, `y la batería sigue (${callar.golpesDeBateriaEnSilencio} golpes)`);
    comprobar(callar.callado && callar.callado.callado && !callar.callado.suena, 'la banda lo cuenta como callado');
    comprobar(callar.primeraDeVuelta !== null && callar.primeraDeVuelta < Math.floor(callar.vueltaPedidaEn) + 2 && callar.calladasAqui.length === 0, `vuelve en el compás siguiente (primera nota en ${callar.primeraDeVuelta && callar.primeraDeVuelta.toFixed(2)}, pedido en ${callar.vueltaPedidaEn.toFixed(2)})`);

    console.log('LA PALABRA, POR EL MANDO:');
    mando.mandar({ tipo: 'banda', accion: 'mira' });
    comprobar(await esperarHasta(() => Boolean(mando.ultimo('banda')), 3000), '«mira» trae la banda al móvil');
    const vista = mando.ultimo('banda');
    const elegido = vista && (vista.musicos.find((m) => m.grupo === 'melodia' && m.suena) || vista.musicos.find((m) => m.grupo === 'armonia' && m.suena));
    comprobar(Boolean(elegido), 'hay un músico tocando a quien darle la palabra' + (elegido ? ` (${elegido.nombre}, ${elegido.id})` : ''));
    if (elegido) {
      const acusesAntes = mando.cuantos('acuse');
      const compasDeLaOrden = await pagina.evaluate(() => Math.floor((Number(window.state.playbackStepCounter) || 0) / (Number(window.STEPS) || 16)));
      mando.mandar({ tipo: 'banda', accion: 'orden', musico: elegido.id, orden: 'palabra', de: 'sonda' });
      comprobar(await esperarHasta(() => mando.cuantos('acuse') > acusesAntes, 3000), 'la orden trae su acuse');
      const acuse = mando.ultimo('acuse', (m) => m.accion === 'banda');
      comprobar(acuse && acuse.aceptada === true && /palabra/.test(String(acuse.dicho)), `aceptada: «${acuse && acuse.dicho}»`);
      comprobar(await esperarHasta(() => { const ultima = mando.ultimo('banda'); return Boolean(ultima && ultima.palabra && ultima.palabra.musico === elegido.id && ultima.musicos.some((m) => m.apartado)); }, 6000), 'al móvil le llega quién tiene la palabra y quién se aparta');
      const durante = mando.ultimo('banda');
      const apartados = durante.musicos.filter((m) => m.apartado).map((m) => m.id);
      comprobar(!apartados.includes(elegido.id) && !apartados.includes('bateria') && !apartados.includes('bajo'), `se apartan ${apartados.join(', ')}; batería y bajo siguen`);
      const compasesDeLaPalabra = await pagina.evaluate(() => window.DirigirLaBanda.COMPASES_DE_LA_PALABRA);
      // Sigue mirando (como el móvil con la tarjeta abierta) hasta que la palabra acabe sola.
      let compasDeLaVuelta = null;
      const fin = Date.now() + 45000;
      while (Date.now() < fin) {
        mando.mandar({ tipo: 'banda', accion: 'mira' });
        const estado = await pagina.evaluate(() => ({ palabra: window.DirigirLaBanda.estado().palabra, calladasAqui: window.DirigirLaBanda.estado().calladasAqui.length, compas: Math.floor((Number(window.state.playbackStepCounter) || 0) / (Number(window.STEPS) || 16)) }));
        if (!estado.palabra && estado.calladasAqui === 0) { compasDeLaVuelta = estado.compas; break; }
        await esperar(150);
      }
      const duro = compasDeLaVuelta === null ? null : compasDeLaVuelta - (compasDeLaOrden + 1);
      comprobar(duro !== null && duro >= compasesDeLaPalabra && duro <= compasesDeLaPalabra + 1, `vuelven solos a los ${compasesDeLaPalabra} compases (medido: ${duro})`);
      comprobar(await esperarHasta(() => { const ultima = mando.ultimo('banda'); return Boolean(ultima && !ultima.palabra && !ultima.musicos.some((m) => m.apartado)); }, 3000), 'y el móvil lo ve');
    }
    const silencios = await pagina.evaluate(() => Object.keys(window.state.channels).filter((pista) => window.state.channels[pista].muted && !/theremin|sawblade/.test(pista)));
    comprobar(silencios.length === 0, 'no queda ningún canal callado' + (silencios.length ? ': ' + silencios.join(', ') : ''));

    console.log('EL QUE DESCANSA ENTRA:');
    mando.mandar({ tipo: 'banda', accion: 'mira' });
    await esperar(1200);
    const invitado = await pagina.evaluate(async () => {
      const compartidas = window.NotasCompartidas;
      const compasDelSecuenciador = () => Math.floor((Number(window.state.playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
      const candidato = window.DirigirLaBanda.musicos().find((m) => m.descansa && m.grupo !== 'bateria' && m.grupo !== 'bajo');
      if (!candidato) return null;
      const pedidoEnCompas = compasDelSecuenciador();
      const pedidoEnAudio = compartidas.compasDeTiempo(window.audioCtx.currentTime);
      const respuesta = window.DirigirLaBanda.ordenar(candidato.id, 'palabra');
      const viaje = { entroEnCompas: null, tuvoLaPalabra: false, estuvoEntrando: false, acaboEnCompas: null };
      const fin = Date.now() + 50000;
      while (Date.now() < fin) {
        await new Promise((r) => setTimeout(r, 100));
        window.DirigirLaBanda.musicos();   // seguir mirando
        const estado = window.DirigirLaBanda.estado();
        const suFicha = estado.musicos.find((m) => m.id === candidato.id) || {};
        if (suFicha.entrando) viaje.estuvoEntrando = true;
        if (suFicha.palabra && !suFicha.entrando && viaje.entroEnCompas === null) { viaje.entroEnCompas = compasDelSecuenciador(); viaje.tuvoLaPalabra = true; }
        if (!estado.palabra) { viaje.acaboEnCompas = compasDelSecuenciador(); break; }
      }
      const notasSuyas = window.__notasDeLaSonda.filter((nota) => nota.pista === candidato.id && nota.compas >= pedidoEnAudio).length;
      return { id: candidato.id, nombre: candidato.nombre, respuesta, pedidoEnCompas, viaje, notasSuyas };
    });
    if (!invitado) console.log('      (ahora mismo nadie descansa en esta canción: no hay a quién invitar)');
    else if (invitado.viaje.tuvoLaPalabra) {
      comprobar(invitado.respuesta.ok && invitado.viaje.estuvoEntrando, `${invitado.nombre} (${invitado.id}) descansaba: «${invitado.respuesta.dicho}»`);
      comprobar(invitado.notasSuyas > 0, `entra: ${invitado.notasSuyas} notas suyas, la palabra desde el compás +${invitado.viaje.entroEnCompas - invitado.pedidoEnCompas}`);
      comprobar(invitado.viaje.acaboEnCompas !== null, 'y la palabra se acaba sola');
    } else {
      // Hay géneros y momentos donde lo calla otra cosa (una baraja de break, el gobernador): la invitación se retira sola.
      comprobar(invitado.viaje.acaboEnCompas !== null && invitado.notasSuyas === 0, `${invitado.nombre} (${invitado.id}) no ha podido entrar y la invitación se retira sola, sin callar a nadie`);
    }
    const silenciosTrasInvitar = await pagina.evaluate(() => Object.keys(window.state.channels).filter((pista) => window.state.channels[pista].muted && !/theremin|sawblade/.test(pista)));
    comprobar(silenciosTrasInvitar.length === 0, 'no queda ningún canal callado' + (silenciosTrasInvitar.length ? ': ' + silenciosTrasInvitar.join(', ') : ''));

    console.log('EL SOLO DE BATERÍA:');
    const solo = await pagina.evaluate(async () => {
      if (!window.SoloDeBateria) return null;
      const compases = [];
      const original = window.SoloDeBateria.compas;
      window.SoloDeBateria.compas = function (opciones) { compases.push({ compasEnElSolo: opciones.compasEnElSolo, largo: opciones.largo }); return original.apply(this, arguments); };
      const respuesta = window.DirigirLaBanda.ordenar('bateria', 'palabra');
      const fin = Date.now() + 40000;
      let tuvoLaPalabra = false;
      while (Date.now() < fin) {
        await new Promise((r) => setTimeout(r, 150));
        window.DirigirLaBanda.musicos();
        const estado = window.DirigirLaBanda.estado();
        if (estado.palabra) tuvoLaPalabra = true;
        else if (tuvoLaPalabra && estado.calladasAqui.length === 0) break;
      }
      window.SoloDeBateria.compas = original;
      const distintos = [...new Set(compases.map((compas) => compas.compasEnElSolo))].sort((uno, otro) => uno - otro);
      return { respuesta, distintos, largo: compases.length ? compases[0].largo : null, partes: distintos.map((compas) => window.SoloDeBateria.parteDelArco(compas, window.DirigirLaBanda.COMPASES_DE_LA_PALABRA)) };
    });
    if (!solo || !solo.distintos.length) console.log('      (este género no compone la batería con la banda: su palabra es el ritmo a solas)');
    else {
      comprobar(solo.respuesta.ok && solo.distintos.length === solo.largo && solo.distintos[0] === 0, `la batería solea sus ${solo.largo} compases (${solo.distintos.join(' ')})`);
      comprobar(solo.partes[0] === 0 && solo.partes[solo.partes.length - 1] === 3, 'con arco: empieza exponiendo y remata en el compás que devuelve a la banda');
    }

    console.log('CANCIÓN NUEVA Y A DORMIR:');
    const cancion = await pagina.evaluate(async () => {
      window.DirigirLaBanda.ordenar('bateria', 'calla');
      await new Promise((r) => setTimeout(r, 4000));
      const bomboCallado = window.state.channels.kick.muted;
      const contadorAntes = window.state.autoComposerSongCounter;
      document.getElementById('smSiguiente')?.click();
      const fin = Date.now() + 30000;
      while (Date.now() < fin && window.state.autoComposerSongCounter === contadorAntes) await new Promise((r) => setTimeout(r, 50));
      await new Promise((r) => setTimeout(r, 1500));
      return { bomboCallado, cambio: window.state.autoComposerSongCounter !== contadorAntes, bomboSigueCallado: window.state.channels.kick.muted, callados: window.DirigirLaBanda.estado().callados };
    });
    comprobar(cancion.bomboCallado, '«calla la batería»: el bombo queda en silencio');
    comprobar(cancion.cambio && !cancion.bomboSigueCallado && cancion.callados.length === 0, 'con canción nueva todo lo ordenado se suelta');
    const bandasAntes = mando.cuantos('banda');
    await pagina.evaluate(() => { const cajon = document.getElementById('smCajonBanda'); cajon.open = false; cajon.dispatchEvent(new Event('toggle')); });
    await esperar(22000);
    comprobar(await pagina.evaluate(() => window.DirigirLaBanda.estado().despierta === false), 'sin miradas ni órdenes, deja de escuchar las notas');
    const bandasAlFinal = mando.cuantos('banda');
    await esperar(2000);
    comprobar(mando.cuantos('banda') === bandasAlFinal && bandasAlFinal - bandasAntes < 40, 'y deja de contar la banda a los móviles');
    const fallosDeLaRed = await pagina.evaluate(() => (window.RedDeFallos ? window.RedDeFallos.fallos().filter((f) => /banda/i.test(String(f.contexto || ''))).map((f) => String(f.contexto) + ': ' + String((f.error && f.error.message) || f.mensaje || '')) : []));
    comprobar(fallosDeLaRed.length === 0 && erroresPagina.length === 0, 'sin excepciones' + (fallosDeLaRed.concat(erroresPagina).length ? ' — ' + fallosDeLaRed.concat(erroresPagina).slice(0, 3).join(' | ') : ''));
  } catch (e) {
    console.error('  FALLA excepción en la sonda:', e && e.message);
    fallos += 1;
  } finally {
    try { if (mando) mando.cerrar(); } catch (_e) { /* ya cerrado */ }
    try { if (navegador) await navegador.close(); } catch (_e) { /* ya cerrado */ }
    try { servidor.close(); } catch (_e) { /* ya cerrado */ }
    try { if (rele && !rele.killed) rele.kill('SIGKILL'); } catch (_e) { /* ya muerto */ }
  }

  console.log('');
  if (fallos) { console.error('DIRIGIR LA BANDA CONTRA RAVERO REAL: ' + fallos + ' fallo(s).'); process.exit(1); }
  console.log('DIRIGIR LA BANDA CONTRA RAVERO REAL: las órdenes caen en el 1, callan, devuelven y viajan por el mando.');
  process.exit(0);
})();

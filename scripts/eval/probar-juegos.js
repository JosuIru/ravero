#!/usr/bin/env node
/**
 * ¿LOS JUEGOS DEL SDK ARRANCAN, CRUZAN SUS PORTALES Y VUELVEN DE SUS SOLOS?
 * ============================================================================
 * Los juegos de sdk/juego comparten armazón (juegos-comun.js) y, desde el 2026-10-01, viven varios
 * en una misma página: portales entre juegos, el eco como llave, los tambores como solo de batería
 * y «El viaje», que los encadena en anillo. Un cambio en el armazón los rompe a todos a la vez y no
 * se nota hasta jugar. Esta vara los abre en Chrome sin pantalla contra dist/juego y comprueba:
 *
 *   cancioneros  cada juego carga SU cancionero y las canciones del repertorio se descodifican
 *   portales     corredor ↔ surf, tabla ↔ sombra y rompeladrillos ↔ serpiente, ida y vuelta desde
 *                las dos páginas: la canción no cambia, los puntos viajan, el muro se conserva
 *   llave        la frase del eco: acertada abre el portal; un fallo la repite, dos la cierran, sin tocar se cierra
 *   solo         el solo de batería desde los siete juegos: entra, dura sus compases y vuelve
 *   remate       avanzar de canción pasa por el compás que toca el jugador y luego entra la siguiente
 *   frases       frases robadas: una ronda entera contra el motor, el juicio, y el robo a la tercera
 *   viaje        la vuelta entera al anillo de seis juegos
 *   inclinacion  la sombra rueda hacia donde se inclina el móvil
 *   pinball      el pinball de la torre: rampa, desagüe, bola presa y atajo, tres bolas, cruces de las
 *                vías, ascensor, drop, imán, caras de la mesa, solo de batería, lluvia de la torre,
 *                azotea (canción siguiente) y un rato de piloto
 *
 * Los portales y los solos se FUERZAN con los ganchos de prueba de cada juego (RaveroCorredor.darLlave,
 * RaveroDemo.abrirPortal, partida.pedirSolo…): se comprueba el cruce, no que el logro lo dispare.
 *
 * Uso:
 *   node scripts/eval/probar-juegos.js                       # todo (unos 12 minutos)
 *   node scripts/eval/probar-juegos.js --solo=portales,llave # solo esas tandas
 *   --capturas=carpeta   guarda una imagen de cada mundo al llegar
 * Antes: `node scripts/motor/build-juego.js` (o `--solo-pagina` si la música ya está renderizada).
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const raizDeLosJuegos = path.join(repo, 'dist', 'juego');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };

function valorDeArgumento(nombre, porDefecto) {
  const conIgual = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return conIgual ? conIgual.slice(nombre.length + 3) : porDefecto;
}
const TANDAS_PEDIDAS = valorDeArgumento('solo', 'cancioneros,portales,llave,solo,remate,frases,viaje,inclinacion,pinball').split(',');
const CARPETA_DE_CAPTURAS = valorDeArgumento('capturas', '');
const espera = (milisegundos) => new Promise((hecho) => setTimeout(hecho, milisegundos));

let fallos = 0;
function comprobar(condicion, texto) {
  console.log(`  ${condicion ? '✓' : '✗'} ${texto}`);
  if (!condicion) fallos += 1;
}

// Una página de juego, cargada y (si se pide) empezada, con la llave y los solos tocados solos.
async function abrirJuego(navegador, puerto, nombre, { empezar = true, tocarLaLlave = true } = {}) {
  const pagina = await navegador.newPage();
  await pagina.setViewport({ width: 900, height: 900 });
  const errores = [];
  pagina.on('pageerror', (error) => errores.push(error.message));
  await pagina.goto(`http://localhost:${puerto}/${nombre}.html`);
  try {
    await pagina.waitForFunction(() => /Música: Ravero|No se pudo/.test((document.getElementById('credito') || {}).textContent || ''), { timeout: 60000 });
  } catch (_error) { errores.push('no llegó a cargar la música'); }
  if (empezar) {
    await pagina.keyboard.press('Enter');
    await espera(1500);
    if (tocarLaLlave) {
      await pagina.evaluate(() => {
        if (!window.RaveroEco) return;
        setInterval(() => { const eco = window.RaveroEco.estado(); if (eco.fase === 'jugando' && eco.turno === 'turno' && eco.tocadas < eco.frase.length) window.RaveroEco.tocar(eco.frase[eco.tocadas]); }, 150);
      });
    }
  }
  const partida = () => pagina.evaluate(() => {
    const laPartida = window.JuegosRavero.partidaDe(document.getElementById('lienzo'));
    const destino = laPartida.destinoDelPortal();
    const puntos = { corredor: 'RaveroCorredor', surf: 'RaveroSurf', tabla: 'RaveroTabla', sombra: 'RaveroDemo', rompeladrillos: 'RaveroRompeladrillos', serpiente: 'RaveroSerpiente', tambores: 'RaveroTambores', eco: 'RaveroEco', dj: 'RaveroDJ', salmon: 'RaveroSalmon', frases: 'RaveroFrases', pinball: 'RaveroPinball' }[laPartida.mundo];
    return { mundo: laPartida.mundo, destino: destino && destino.clave, cancion: laPartida.cancion, fase: laPartida.fase, cambiando: laPartida.cambiando,
      puntos: window[puntos] ? window[puntos].estado().puntos : 0, titulo: document.querySelector('h1').textContent };
  });
  const esperarMundo = async (clave, segundos, mientras) => {
    const inicio = Date.now();
    while (Date.now() - inicio < segundos * 1000) {
      if ((await partida()).mundo === clave) return true;
      if (mientras) await mientras();
      await espera(mientras ? 40 : 250);
    }
    return (await partida()).mundo === clave;
  };
  const captura = async (rotulo) => { if (CARPETA_DE_CAPTURAS) { fs.mkdirSync(CARPETA_DE_CAPTURAS, { recursive: true }); await pagina.screenshot({ path: path.join(CARPETA_DE_CAPTURAS, `${rotulo}.png`) }); } };
  return { pagina, errores, partida, esperarMundo, captura };
}

// Cómo se fuerza el portal de cada juego. Devuelve cada cuántos milisegundos repetir el empujón.
const EMPUJONES = {
  corredor: { cada: 400, hacer: () => { window.RaveroCorredor.piloto(true); window.RaveroCorredor.darLlave(); } },
  surf: { cada: 40, hacer: () => { const portal = window.RaveroSurf.portal(); if (window.RaveroSurf.estado().cogidasEnEstaVuelta < 6) window.RaveroSurf.darNotas(6); if (portal) window.RaveroSurf.ponerAltura(portal.altura - 16); } },
  tabla: { cada: 400, hacer: () => { const partida = window.JuegosRavero.partidaDe(document.getElementById('lienzo')); window.RaveroTabla.salirAlMundo(partida.destinoDelPortal().clave); } },
  sombra: { cada: 400, hacer: () => { window.RaveroDemo.abrirPortal(); const portal = window.RaveroDemo.portal(); if (portal) window.RaveroDemo.ponerJugador(portal.x, portal.y, 0, 0); } },
  rompeladrillos: { cada: 1500, hacer: () => { window.RaveroRompeladrillos.darCapsula('portal'); } },
  serpiente: { cada: 400, hacer: () => { window.RaveroSerpiente.abrirPortal(); const celda = window.RaveroSerpiente.portal(); if (celda) window.RaveroSerpiente.ponerCabeza(celda[0] - 1, celda[1], [1, 0]); } },
  dj: { cada: 400, hacer: () => { window.RaveroDJ.darPublico(100); window.RaveroDJ.cruzar(); } },
  salmon: { cada: 2500, hacer: () => { if (!window.RaveroSalmon.estado().enElAire) { window.RaveroSalmon.alPieDeLaCascada(); window.RaveroSalmon.saltarEnElUno(); } } },
};

// Cruza el portal del juego en el que se está. El solo del corredor puede comerse una vuelta: 150 s de margen.
async function cruzarElPortal(juego, hacia) {
  const inicio = Date.now();
  let ultimoEmpujon = 0;
  while (Date.now() - inicio < 150000) {
    const estado = await juego.partida();
    if (estado.mundo === hacia) break;
    const empujon = EMPUJONES[estado.mundo];
    if (empujon && Date.now() - ultimoEmpujon >= empujon.cada) { await juego.pagina.evaluate(`(${empujon.hacer.toString()})()`); ultimoEmpujon = Date.now(); }
    await espera(40);
  }
  await juego.pagina.evaluate(() => { if (window.RaveroCorredor) window.RaveroCorredor.piloto(false); });
  return { cruzo: (await juego.partida()).mundo === hacia, segundos: Math.round((Date.now() - inicio) / 1000) };
}

const TANDAS = {
  async cancioneros(navegador, puerto) {
    for (const nombre of ['corredor', 'rompeladrillos', 'serpiente', 'sombra', 'salmon', 'tabla', 'tambores', 'eco', 'surf', 'dj', 'frases', 'pinball', 'viaje']) {
      const juego = await abrirJuego(navegador, puerto, nombre, { tocarLaLlave: false });
      const credito = await juego.pagina.evaluate(() => (document.getElementById('credito') || {}).textContent || '');
      await espera(1500);
      comprobar(juego.errores.length === 0 && /Música: Ravero/.test(credito), `${nombre.padEnd(15)} ${credito.replace('Música: Ravero, el motor libre ', '')}${juego.errores.length ? ` · ${juego.errores.slice(0, 2).join(' | ')}` : ''}`);
      await juego.pagina.close();
    }
    const juego = await abrirJuego(navegador, puerto, 'surf', { empezar: false });
    const canciones = await juego.pagina.evaluate(async () => {
      const repertorio = await (await fetch('musica/niveles.json')).json();
      const contexto = new AudioContext();
      const lineas = [];
      for (const nivel of repertorio.niveles) {
        try {
          const musica = await window.RaveroAdaptativo.cargar(`${nivel.manifiesto}?v=${nivel.version}`, { contexto });
          lineas.push({ bien: true, texto: `${nivel.id.padEnd(12)} ${String(nivel.tempo).padStart(3)} BPM · ${window.JuegosRavero.melodiaDe(musica.partitura || {}).length} notas de melodía para el juego` });
          if (musica.soltar) musica.soltar();
        } catch (error) { lineas.push({ bien: false, texto: `${nivel.id}: ${error.message}` }); }
      }
      return lineas;
    });
    for (const cancion of canciones) comprobar(cancion.bien, cancion.texto);
    await juego.pagina.close();
  },

  async portales(navegador, puerto) {
    for (const [unJuego, elOtro] of [['corredor', 'surf'], ['tabla', 'sombra'], ['rompeladrillos', 'serpiente']]) {
      for (const [casa, visita] of [[unJuego, elOtro], [elOtro, unJuego]]) {
        console.log(`== ${casa}.html`);
        const juego = await abrirJuego(navegador, puerto, casa);
        let estado = await juego.partida();
        comprobar(estado.mundo === casa && estado.destino === visita, `empieza en ${casa} y su portal lleva a ${estado.destino}`);
        let ladrillosAlIrse = null;
        for (const hacia of [visita, casa]) {
          if (estado.mundo === 'rompeladrillos') { await juego.pagina.evaluate(() => window.RaveroRompeladrillos.romperAlgunos(7)); ladrillosAlIrse = await juego.pagina.evaluate(() => window.RaveroRompeladrillos.estado().quedan); }
          const puntosAntes = (await juego.partida()).puntos;
          const { cruzo, segundos } = await cruzarElPortal(juego, hacia);
          await espera(1500);
          estado = await juego.partida();
          comprobar(cruzo, `cruza a ${hacia} pasando por la llave (${segundos} s; título «${estado.titulo}»)`);
          comprobar(estado.cancion === 0 && estado.fase === 'jugando' && !estado.cambiando, 'la canción no cambia y se sigue jugando');
          comprobar(estado.puntos >= puntosAntes, `los puntos viajan (${puntosAntes} → ${estado.puntos})`);
          if (hacia === 'rompeladrillos' && ladrillosAlIrse !== null) comprobar((await juego.pagina.evaluate(() => window.RaveroRompeladrillos.estado().quedan)) === ladrillosAlIrse, `el muro está como se dejó (${ladrillosAlIrse} ladrillos)`);
          if (casa === 'tabla' && hacia === 'sombra') {
            const tabla = await juego.pagina.evaluate(() => window.RaveroTabla.estado());
            comprobar(Object.keys(tabla.capasEnviadas).length === 0 && !tabla.repitiendo && !tabla.otraSala, 'la tabla soltó la música al salir (capas, hoyo, otra sala)');
          }
          await juego.captura(`portal-${casa}-a-${hacia}`);
        }
        comprobar(juego.errores.length === 0, `sin errores de página${juego.errores.length ? `: ${juego.errores.slice(0, 3).join(' | ')}` : ''}`);
        await juego.pagina.close();
      }
    }
  },

  async llave(navegador, puerto) {
    const juego = await abrirJuego(navegador, puerto, 'sombra', { tocarLaLlave: false });
    const pedirPortal = () => juego.pagina.evaluate(`(${EMPUJONES.sombra.hacer.toString()})()`);
    const esperarTurno = () => juego.pagina.waitForFunction(() => window.RaveroEco.estado().turno === 'turno', { timeout: 30000 });
    await pedirPortal();
    comprobar(await juego.esperarMundo('eco', 3), 'pedir el portal lleva a la llave (eco)');
    await esperarTurno();
    await juego.captura('llave');
    const frase = await juego.pagina.evaluate(() => window.RaveroEco.estado().frase.length);
    comprobar(frase === 3, `la frase de la llave tiene tres notas (${frase})`);
    const fallar = () => juego.pagina.evaluate(() => { const eco = window.RaveroEco.estado(); window.RaveroEco.tocar((eco.frase[eco.tocadas] + 1) % eco.teclas.length); });
    await fallar();
    await espera(1500);
    comprobar((await juego.partida()).mundo === 'eco', 'el primer fallo no cierra el portal: la frase se repite');
    await esperarTurno();
    await fallar();
    comprobar(await juego.esperarMundo('sombra', 5), 'el segundo fallo cierra el portal y devuelve a la sombra');
    await espera(1500);
    await pedirPortal();
    await juego.esperarMundo('eco', 3);
    comprobar(await juego.esperarMundo('sombra', 40), 'sin tocar nada, el portal se cierra solo y devuelve a la sombra');
    await espera(1500);
    await pedirPortal();
    await juego.esperarMundo('eco', 3); await esperarTurno();
    for (let nota = 0; nota < 3; nota += 1) { await juego.pagina.evaluate(() => { const eco = window.RaveroEco.estado(); window.RaveroEco.tocar(eco.frase[eco.tocadas]); }); await espera(250); }
    comprobar(await juego.esperarMundo('tabla', 5), 'la frase bien repetida abre el portal: a la tabla');
    comprobar(juego.errores.length === 0, `sin errores de página${juego.errores.length ? `: ${juego.errores.join(' | ')}` : ''}`);
    await juego.pagina.close();
  },

  // EL REMATE: avanzar de canción pasa por un compás que toca el jugador; la canción siguiente entra después.
  async remate(navegador, puerto) {
    const juego = await abrirJuego(navegador, puerto, 'corredor');
    await juego.pagina.evaluate(() => window.RaveroCorredor.avanzar());
    await espera(300);
    let estado = await juego.partida();
    comprobar(estado.cambiando && estado.cancion === 0, 'pedir la canción siguiente abre el remate (cambiando, misma canción)');
    const inicio = Date.now();
    while (Date.now() - inicio < 20000) { estado = await juego.partida(); if (estado.cancion === 1) break; await espera(200); }
    comprobar(estado.cancion === 1 && estado.fase === 'jugando', `tras el remate entra la canción siguiente (${Math.round((Date.now() - inicio) / 1000)} s)`);
    comprobar(juego.errores.length === 0, `sin errores de página${juego.errores.length ? `: ${juego.errores.join(' | ')}` : ''}`);
    await juego.pagina.close();
  },

  // FRASES ROBADAS: se juega contra el motor tocando en cada turno propio; a la tercera ronda hay robo.
  async frases(navegador, puerto) {
    const juego = await abrirJuego(navegador, puerto, 'frases');
    const inicio = Date.now();
    let estado = null;
    while (Date.now() - inicio < 150000) {
      estado = await juego.pagina.evaluate(() => window.RaveroFrases.estado());
      if (estado.robos >= 1) break;
      // En el turno propio, una nota cada 300 ms (tecla al azar entre las ocho).
      await juego.pagina.evaluate(() => { const e = window.RaveroFrases.estado(); if (e.ronda) window.RaveroFrases.tocar(Math.floor(Math.random() * e.teclas.length)); });
      await espera(300);
    }
    comprobar(estado && estado.rondasJugadas >= 3, `se han jugado tres rondas (${estado && estado.rondasJugadas}) en ${Math.round((Date.now() - inicio) / 1000)} s`);
    comprobar(estado && estado.juicio && estado.juicio.length === 2 && estado.juicio.every((encaje) => encaje >= 0), `el juicio puntúa a los dos (${estado && estado.juicio})`);
    comprobar(estado && estado.robos >= 1 && estado.motivo > 0, `hubo robo y hay motivo de la noche (${estado && estado.motivo} notas de ${estado && estado.motivoDe})`);
    comprobar(estado && estado.puntos[0] > 0 && estado.puntos[1] > 0, `los dos tienen puntos (${estado && estado.puntos})`);
    comprobar(juego.errores.length === 0, `sin errores de página${juego.errores.length ? `: ${juego.errores.slice(0, 3).join(' | ')}` : ''}`);
    await juego.pagina.close();
  },

  async solo(navegador, puerto) {
    for (const casa of ['corredor', 'surf', 'tabla', 'sombra', 'rompeladrillos', 'serpiente', 'salmon', 'dj']) {
      console.log(`== ${casa}.html`);
      const juego = await abrirJuego(navegador, puerto, casa);
      const pedirSolo = () => juego.pagina.evaluate(() => window.JuegosRavero.partidaDe(document.getElementById('lienzo')).pedirSolo());
      comprobar(await pedirSolo(), 'el solo se puede pedir');
      comprobar(await juego.esperarMundo('tambores', 3), 'está en los tambores');
      const vuelveA = await juego.pagina.evaluate(() => { const solo = window.RaveroTambores.solo(); window.RaveroTambores.piloto(true); return solo && solo.vuelveA; });
      comprobar(vuelveA === casa, `el solo sabe adónde volver (${vuelveA})`);
      await juego.captura(`solo-${casa}`);
      const inicio = Date.now();
      comprobar(await juego.esperarMundo(casa, 60), `vuelve solo a ${casa} (${Math.round((Date.now() - inicio) / 1000)} s)`);
      const estado = await juego.partida();
      const premio = await juego.pagina.evaluate(() => { window.RaveroTambores.piloto(false); return window.RaveroTambores.estado().puntos; });
      comprobar(premio > 0 && estado.cancion === 0 && estado.fase === 'jugando', `hubo premio (${premio}), la canción no cambió y se sigue jugando`);
      await espera(1200);
      await pedirSolo(); await espera(300);
      await juego.pagina.keyboard.press('r'); await espera(800);
      comprobar((await juego.partida()).mundo === casa, `«de nuevo» en mitad de un solo devuelve a ${casa}`);
      comprobar(juego.errores.length === 0, `sin errores de página${juego.errores.length ? `: ${juego.errores.slice(0, 3).join(' | ')}` : ''}`);
      await juego.pagina.close();
    }
  },

  async viaje(navegador, puerto) {
    const juego = await abrirJuego(navegador, puerto, 'viaje');
    await juego.pagina.evaluate(() => window.RaveroTambores.piloto(true));
    const anillo = ['corredor', 'surf', 'tabla', 'sombra', 'rompeladrillos', 'serpiente', 'salmon', 'dj'];
    let estado = await juego.partida();
    comprobar(estado.mundo === 'corredor' && estado.destino === 'surf', `empieza en el corredor y su portal lleva al surf (${estado.mundo} → ${estado.destino})`);
    for (let paso = 0; paso < anillo.length; paso += 1) {
      const hacia = anillo[(paso + 1) % anillo.length];
      const { cruzo, segundos } = await cruzarElPortal(juego, hacia);
      estado = await juego.partida();
      comprobar(cruzo, `${anillo[paso]} → ${hacia} (${segundos} s; su portal lleva a ${estado.destino})`);
      if (!cruzo) break;
      await espera(2500);
      await juego.captura(`viaje-${paso + 1}-${hacia}`);
    }
    // Al cerrar la vuelta se para el juego con «tu versión» (la grabación de la vuelta); al seguir, se juega.
    const conVersion = await juego.pagina.waitForFunction(() => { const laPartida = window.JuegosRavero.partidaDe(document.getElementById('lienzo')); return laPartida.version && laPartida.fase === 'pausa'; }, { timeout: 8000 }).then(() => true).catch(() => false);
    comprobar(conVersion, 'al cerrar la vuelta aparece «tu versión» con la grabación');
    await juego.captura('viaje-version');
    await juego.pagina.evaluate(() => window.JuegosRavero.partidaDe(document.getElementById('lienzo')).pausar());
    await espera(500);
    estado = await juego.partida();
    comprobar(estado.cancion === 0 && estado.fase === 'jugando', 'tras la vuelta entera sigue la misma canción y se sigue jugando');
    const vueltas = await juego.pagina.evaluate(() => window.JuegosRavero.partidaDe(document.getElementById('lienzo')).vueltasAlAnillo);
    comprobar(vueltas === 1, `la vuelta al anillo se cuenta y se celebra (${vueltas})`);
    comprobar(juego.errores.length === 0, `sin errores de página${juego.errores.length ? `: ${juego.errores.slice(0, 4).join(' | ')}` : ''}`);
    await juego.pagina.close();
  },

  async inclinacion(navegador, puerto) {
    const juego = await abrirJuego(navegador, puerto, 'sombra');
    const donde = () => juego.pagina.evaluate(() => window.RaveroDemo.jugador());
    const alCentro = () => juego.pagina.evaluate(() => window.RaveroDemo.ponerJugador(410, 280, 0, 0));
    const inclinar = (x, y) => juego.pagina.evaluate((inclinacionX, inclinacionY) => window.RaveroDemo.inclinar(inclinacionX, inclinacionY), x, y);
    for (const [x, y, nombre] of [[1, 0, 'la derecha'], [-1, 0, 'la izquierda'], [0, 1, 'abajo'], [0, -1, 'arriba']]) {
      await inclinar(0, 0); await alCentro(); await espera(100);
      const antes = await donde();
      await inclinar(x, y); await espera(700);
      const despues = await donde();
      comprobar((despues.x - antes.x) * x + (despues.y - antes.y) * y > 60, `inclinado hacia ${nombre}, rueda hacia ${nombre} (${antes.x},${antes.y} → ${despues.x},${despues.y})`);
    }
    await inclinar(0, 0); await alCentro(); await espera(900);
    const quieto = await donde();
    comprobar(Math.hypot(quieto.x - 410, quieto.y - 280) < 12, `con el móvil plano se queda quieto (${quieto.x},${quieto.y})`);
    comprobar(juego.errores.length === 0, `sin errores de página${juego.errores.length ? `: ${juego.errores.join(' | ')}` : ''}`);
    await juego.pagina.close();
  },
  // EL PINBALL DE LA TORRE (2026-11-11): cada pieza se fuerza con sus ganchos (RaveroPinball.*) y se
  // comprueba adónde acaba la bola. Las mesas: 0 batería, 1 bajo, 2 armonía, 3 melodía.
  async pinball(navegador, puerto) {
    const juego = await abrirJuego(navegador, puerto, 'pinball');
    const P = (codigo, ...argumentos) => juego.pagina.evaluate(codigo, ...argumentos);
    const estado = () => P(() => window.RaveroPinball.estado());
    const esperarQue = async (condicion, milisegundos) => {
      const inicio = Date.now();
      let visto = await estado();
      while (!condicion(visto) && Date.now() - inicio < milisegundos) { await espera(100); visto = await estado(); }
      return visto;
    };
    const irA = async (mesa) => { await P((indice) => window.RaveroPinball.irA(indice), mesa); await espera(60); };
    const ponerBola = (x, y, vx, vy) => P((bolaX, bolaY, bolaVx, bolaVy) => window.RaveroPinball.ponerBola(bolaX, bolaY, bolaVx, bolaVy), x, y, vx, vy);
    const pala = (indice, pulsada) => P((cual, abajo) => window.RaveroPinball.pala(cual, abajo), indice, pulsada);
    let visto;

    await irA(0); await ponerBola(110, 260, 0, -900);
    visto = await esperarQue((e) => e.planta === 1 && e.modo === 'jugando', 1500);
    comprobar(visto.planta === 1, `rampa de la batería: sube al bajo (planta ${visto.planta})`);

    // Lejos del salvabolas (|x − 240| > 44): cae por el desagüe a la mesa de abajo.
    await irA(1); await ponerBola(190, 835, 0, 500);
    visto = await esperarQue((e) => e.planta === 0, 1500);
    comprobar(visto.planta === 0, `desagüe del bajo: cae a la batería (planta ${visto.planta})`);

    await irA(1); await ponerBola(70, 150, 0, 60);
    visto = await esperarQue((e) => e.presas[1], 1000);
    comprobar(visto.presas[1] && visto.planta === 1, `agujero vacío del bajo: se queda la bola (presas ${visto.presas.join(',')}, planta ${visto.planta})`);
    await espera(1000); await ponerBola(70, 150, 0, 60);
    visto = await esperarQue((e) => e.planta === 3 && e.modo === 'jugando', 2000);
    comprobar(visto.planta === 3, `agujero con su bola presa: atajo del bajo a la melodía (planta ${visto.planta})`);
    await espera(2400); await ponerBola(70, 390, 0, 60);   // el agujero de llegada duerme 1,4 s
    visto = await esperarQue((e) => e.bolas === 3, 1000);
    comprobar(visto.bolas === 3 && visto.presas.every((presa) => !presa), `segunda presa (melodía): salen tres bolas (${visto.bolas}, presas ${visto.presas.join(',')})`);

    for (const [palaPulsada, ramal, plantaFinal] of [[0, 'vuelta', 1], [1, 'subida', 2]]) {
      await irA(1); await ponerBola(240, 400, 0, 0); await pala(palaPulsada, true);
      await P(() => window.RaveroPinball.entrarEnVia(0));
      visto = await esperarQue((e) => e.via === ramal, 1500);
      const tomado = visto.via;
      visto = await esperarQue((e) => !e.via && e.modo === 'jugando', 3000);
      await pala(palaPulsada, false);
      comprobar(tomado === ramal && visto.planta === plantaFinal, `cruce del mástil con la pala ${palaPulsada ? 'derecha' : 'izquierda'}: ramal «${tomado}», acaba en la planta ${visto.planta}`);
    }

    await irA(0); await ponerBola(240, 400, 0, 0);
    await P(() => window.RaveroPinball.entrarEnVia(1));
    visto = await esperarQue((e) => e.planta === 3 && e.modo === 'jugando', 5000);
    comprobar(visto.planta === 3 && visto.ascensores === 1, `ascensor: de la batería a la melodía sin parar (planta ${visto.planta})`);

    await irA(1); await ponerBola(130, 150, 0, -250);
    visto = await esperarQue((e) => e.enDrop, 1000);
    comprobar(visto.enDrop && Object.values(visto.capas).every((nivel) => nivel === 0), `drop: la música calla (${JSON.stringify(visto.capas)})`);
    visto = await esperarQue((e) => !e.enDrop, 6000);
    comprobar(!visto.enDrop && visto.capas.bajo > 0.5, `drop: la música vuelve al acabar el compás (bajo ${visto.capas.bajo})`);

    await irA(0); await ponerBola(120, 620, 0, 0); await espera(50);
    const antesDelIman = (await estado()).bola;
    await pala(0, true); await pala(1, true); await espera(400);
    visto = await estado();
    await pala(0, false); await pala(1, false);
    comprobar(visto.iman || antesDelIman.y - visto.bola.y > 100, `imán: las dos palas suben la bola hacia el parachoques (y ${antesDelIman.y} → ${visto.bola.y})`);

    await irA(2); await ponerBola(240, 560, 0, -200);
    await P(() => window.RaveroPinball.despertar());
    visto = await estado();
    comprobar(visto.caras[2] === 1, `la armonía despierta: cambia de cara (${visto.caras[2]})`);
    await P(() => window.RaveroPinball.encender(2));
    visto = await estado();
    comprobar(visto.caras[2] === 2 && visto.completas[2], `la armonía encendida: su tercera cara (${visto.caras[2]})`);

    // El solo: encender la batería lleva a los tambores, y se vuelve al pinball.
    await irA(0); await ponerBola(240, 500, 0, -200);
    await P(() => window.RaveroPinball.encender(0));
    const alSolo = await juego.esperarMundo('tambores', 5);
    const deVuelta = alSolo && await juego.esperarMundo('pinball', 40);
    comprobar(alSolo && deVuelta, `batería encendida: solo de batería y vuelta al pinball (${alSolo ? 'fue' : 'no fue'}, ${deVuelta ? 'volvió' : 'no volvió'})`);

    // La lluvia: la cuarta mesa encendida trae cuatro bolas. (De la melodía hacia abajo: la batería ya está encendida.)
    await espera(500); await ponerBola(240, 500, 0, -200);
    await P(() => { for (let indice = 3; indice >= 0; indice -= 1) window.RaveroPinball.encender(indice); });
    visto = await estado();
    comprobar(visto.lluvia && visto.bolas === 4 && visto.salvabolas, `torre entera: lluvia de cuatro bolas con el desagüe cerrado (${visto.bolas} bolas)`);

    const cancionAntes = (await juego.partida()).cancion;
    await P(() => window.RaveroPinball.irA(3));
    await espera(60); await ponerBola(240, 200, 0, -900);
    const inicioDeLaAzotea = Date.now();
    let cancionDespues = cancionAntes;
    while (cancionDespues === cancionAntes && Date.now() - inicioDeLaAzotea < 20000) { await espera(300); cancionDespues = (await juego.partida()).cancion; }
    comprobar(cancionDespues !== cancionAntes, `azotea con la torre encendida: canción siguiente (${cancionAntes} → ${cancionDespues})`);

    await espera(1500);
    await P(() => { window.RaveroPinball.irA(0); window.RaveroPinball.piloto(true); });
    await espera(20000);
    visto = await estado();
    await P(() => window.RaveroPinball.piloto(false));
    comprobar(visto.puntos > 0 && visto.fase === 'jugando', `20 s de piloto: sigue jugando (${visto.puntos} puntos, planta ${visto.planta}, ${visto.bolasPerdidas} bolas perdidas)`);
    await juego.captura('pinball');
    comprobar(juego.errores.length === 0, `sin errores de página${juego.errores.length ? `: ${juego.errores.join(' | ')}` : ''}`);
    await juego.pagina.close();
  },
};

async function main() {
  if (!fs.existsSync(path.join(raizDeLosJuegos, 'musica', 'niveles.json'))) {
    console.error('✗ No hay dist/juego/musica/niveles.json: primero `node scripts/motor/build-juego.js`.');
    process.exit(2);
  }
  const desconocidas = TANDAS_PEDIDAS.filter((tanda) => !TANDAS[tanda]);
  if (desconocidas.length) { console.error(`✗ Tandas que no existen: ${desconocidas.join(', ')}. Las hay: ${Object.keys(TANDAS).join(', ')}.`); process.exit(2); }
  const servidor = http.createServer((peticion, respuesta) => {
    const ruta = path.join(raizDeLosJuegos, decodeURIComponent(peticion.url.split('?')[0]));
    fs.readFile(ruta, (error, datos) => {
      if (error) { respuesta.writeHead(404); respuesta.end(); return; }
      respuesta.writeHead(200, { 'Content-Type': TIPOS[path.extname(ruta)] || 'application/octet-stream' });
      respuesta.end(datos);
    });
  });
  await new Promise((escuchando) => servidor.listen(0, escuchando));
  const navegador = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  try {
    for (const tanda of TANDAS_PEDIDAS) {
      console.log(`\n── ${tanda} ──`);
      await TANDAS[tanda](navegador, servidor.address().port);
    }
  } finally {
    await navegador.close();
    servidor.close();
  }
  console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN');
  process.exit(fallos ? 1 : 0);
}

main().catch((error) => { console.error(error); process.exit(1); });

/**
 * ARNÉS DE CANCIÓN — un solo recorrido, muchos lectores (2026-09-17)
 * ================================================================================================
 * 109 sondas de scripts/eval abrían cada una su servidor y su Chrome, cargaban la app, fijaban
 * género y canción y recorrían compases — cada una a su manera, y cada una con sus trampas
 * (la cara pegada por el contador de canción, `window.startAudio` que no existe, localStorage
 * heredado entre géneros, alias de género que el mapa no conoce). Un arreglo en una no llegaba
 * a las otras. Aquí vive ese recorrido UNA vez: graba, compás a compás, lo que el motor DECIDE
 * (notas escritas por pista, fader, mute, instrumento del mapa / del canal / resuelto, permiso del
 * gobernador de densidad, fase y sección) y lo devuelve como una GRABACIÓN. Las preguntas
 * ("¿suena lo que se escribe?", "¿cae a por defecto?") son LECTORES en scripts/eval/lectores/:
 * funciones puras sobre la grabación, sin navegador.
 *
 * OJO (2026-12-18): `leadDeLaCara` es el solista que SONÓ (receta.lead tras rotar), no el que la cara declara. En
 * electrónica el solista rota por canción: la voz declarada está en `leadDeclaradoPorLaCara` y la rotación en
 * `solistaDeLaVuelta` (null si no rotó).
 *
 * Caché: reportes/cache/arnes/<huella-del-código>/<género>-<canción>-<compases>.json. La huella es
 * HEAD + el diff sin commitear de src/, app.js, index.html y los manifiestos de samples: tocar el motor
 * (o lo que carga) la invalida sola.
 *
 * Uso desde un script:
 *   const arnes = require('../lib/arnes-cancion');
 *   const sesion = await arnes.abrir();
 *   const grabacion = await sesion.grabar({ genero: 'rock', numeroCancion: 1, compases: 96 });
 *   await sesion.cerrar();
 */
'use strict';
const puppeteer = require('puppeteer-core');
const { spawn, execSync } = require('child_process');
const criptografia = require('crypto');
const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const VERSION_GRABACION = 48; // súbela si cambia lo que se graba: invalida la caché (48: el mantenimiento recibe el compás del transporte, como en directo; 47: el golpe de la canción partida manda sobre la baraja, como al sonar; 46: cancionPartida declarada, y su batería, que pone golpes fuera de la rejilla; 45: raizQueSuena prefiere el bajo a la melodía si no hay acordes; 44: la batería cuenta también los golpes que calla la baraja de builds; 43: armonia.raizQueSuena, la raíz del acorde que sonó en el compás; 42: la fase de la misión de órbita y las fases en que suena la cara, lector cartas-de-idioma; 41: la firma de sonido de la canción por compás; 40: el solista de la vuelta y el lead que declara la cara, lector cartas-de-idioma; 39: la carta de break de la canción, lector dramaturgia; 38: la segunda mitad sin acorde es ausencia, no un Do; 37: las sombras del grito de dark, contadas aparte para la densidad; 36: sin las sombras del grito de dark; 35: silencio buscado por pista, lector compone-y-no-suena; 34: el tresillo ausente es null, no 0; 33: tresillo de la cara por compás; 32: escucha del acompañamiento y ataques del tema por compás, lectores escucha-del-solista y frase-predecible; 31: posición exacta y vista desincronizada de los clips en ticks, lector vista-de-ticks; 30: golpes de clave del compás, lector clave; 29: gesto de final por compás, lector final; 28: notas de las pistas de percusión con banco, lector zonas-de-banco; 25: Motor.preparar antes de grabar; 26: bpm por compás; 27: swing por compás)

function huellaDelCodigo() {
  try {
    const cabeza = execSync('git rev-parse HEAD', { cwd: RAIZ }).toString().trim();
    const sinCommitear = execSync('git diff HEAD -- src app.js index.html', { cwd: RAIZ, maxBuffer: 256 * 1024 * 1024 });
    // LOS ARCHIVOS NUEVOS TAMBIÉN SON CÓDIGO (2026-10-09): `git diff` no ve lo que aún no tiene `git add`.
    // Un módulo nuevo de src/ se editaba, la huella no cambiaba y el censo devolvía "(caché)" con la versión
    // anterior: un A/B que comparaba el arreglo consigo mismo. Su contenido entra en la huella.
    const huella = criptografia.createHash('sha1').update(cabeza).update(sinCommitear);
    const nuevos = execSync('git ls-files --others --exclude-standard -- src', { cwd: RAIZ }).toString().split('\n').filter(Boolean).sort();
    for (const archivo of nuevos) huella.update(archivo).update(fs.readFileSync(path.join(RAIZ, archivo)));
    // LOS MANIFIESTOS DE SAMPLES TAMBIÉN DECIDEN (2026-11-03): lo grabado lee de ellos zonas, rangos y qué
    // banco existe (percusionConBanco, instrumento resuelto). Cambiar un *-manifest.json sin tocar src/
    // dejaba la huella igual y el censo servía de caché la grabación con el manifiesto viejo.
    const patronManifiestos = ':(glob)assets/**/*-manifest.json';
    huella.update(execSync(`git diff HEAD -- '${patronManifiestos}'`, { cwd: RAIZ, maxBuffer: 256 * 1024 * 1024 }));
    const manifiestosNuevos = execSync(`git ls-files --others --exclude-standard -- '${patronManifiestos}'`, { cwd: RAIZ })
      .toString().split('\n').filter(Boolean).sort();
    for (const archivo of manifiestosNuevos) huella.update(archivo).update(fs.readFileSync(path.join(RAIZ, archivo)));
    return huella.update(String(VERSION_GRABACION)).digest('hex').slice(0, 12);
  } catch (error) { return null; } // sin git no hay caché fiable
}

// PUERTO LIBRE DE VERDAD (2026-11-03). Antes era 8190 + aleatorio(60): con dos sesiones midiendo a la vez
// podían caer en el mismo, el python del segundo moría en silencio (stdio ignorado) y esperarServidor se
// conformaba con CUALQUIER respuesta — la del servidor de la otra sesión, que sirve OTRO árbol: se grababa
// el código ajeno. Ahora se pide al sistema un puerto libre (escuchar en el 0 y leer cuál dio).
function pedirPuertoLibre() {
  return new Promise((resolver, rechazar) => {
    const sondaDePuerto = net.createServer();
    sondaDePuerto.unref();
    sondaDePuerto.on('error', rechazar);
    sondaDePuerto.listen(0, '127.0.0.1', () => {
      const { port: puertoLibre } = sondaDePuerto.address();
      sondaDePuerto.close(() => resolver(puertoLibre));
    });
  });
}

// Entre cerrar la sonda y que python escuche, otro proceso aún podría quedarse el puerto. Por eso no basta
// con «responde»: el hijo tiene que seguir vivo y servir el index.html de ESTE árbol, byte a byte.
function esperarServidor(url, { procesoServidor, rutaLocalEsperada } = {}) {
  return new Promise((resolver, rechazar) => {
    const inicio = Date.now();
    let salidaDelServidor = null;
    if (procesoServidor) {
      procesoServidor.once('exit', (codigo, senal) => { salidaDelServidor = `código ${codigo}${senal ? `, señal ${senal}` : ''}`; });
    }
    (function intentar() {
      if (salidaDelServidor) {
        const errorDelHijo = procesoServidor.erroresAcumulados ? `: ${procesoServidor.erroresAcumulados.trim().split('\n').slice(-3).join(' | ')}` : '';
        rechazar(new Error(`el servidor del arnés murió al arrancar (${salidaDelServidor})${errorDelHijo}`));
        return;
      }
      const reintentarOFallar = (motivo) => (Date.now() - inicio > 20000
        ? rechazar(new Error(`servidor no arranca: ${motivo}`)) : setTimeout(intentar, 250));
      http.get(url, (respuesta) => {
        const trozos = [];
        respuesta.on('data', (trozo) => trozos.push(trozo));
        respuesta.on('end', () => {
          if (!rutaLocalEsperada) { resolver(); return; }
          // El archivo local se lee DESPUÉS de la respuesta: si otra sesión lo acaba de editar, ambos lo ven igual.
          const servido = Buffer.concat(trozos);
          const local = fs.readFileSync(rutaLocalEsperada);
          if (respuesta.statusCode === 200 && servido.equals(local)) resolver();
          else rechazar(new Error(`el puerto de ${url} lo sirve OTRO servidor (HTTP ${respuesta.statusCode}, contenido distinto del de ${rutaLocalEsperada}): no grabo código ajeno`));
        });
        respuesta.on('error', () => reintentarOFallar('respuesta cortada'));
      }).on('error', (error) => reintentarOFallar(error.code || error.message))
        // Un ocupante que acepta la conexión y no contesta colgaría la espera para siempre.
        .setTimeout(3000, function cortarPeticionColgada() { this.destroy(new Error('sin respuesta en 3 s')); });
    })();
  });
}

// Corre DENTRO de la página. Autocontenida: puppeteer la serializa.
function grabarEnLaPagina(genero, numeroCancion, compases, control, knobs, espia) {
  // Knobs de atribución (apagar UNA autoridad y comparar en la misma tanda).
  Object.assign(window, knobs || {});
  // Espía: código que se ejecuta antes de grabar y deja lo que quiera en window.__espia (se devuelve).
  window.__espia = [];
  if (espia) { try { (0, eval)(espia); } catch (e) { window.__espia.push('espía roto: ' + e.message); } }
  const PASOS = window.STEPS || 16;
  const estado = window.state;
  const PERCUSION = /^(kick|snare|hihat|clap|perc|drums|theremin|sawblade|ride|crash|tom|shaker|conga|bongo|cajon|palmas)$/;
  window.AUTODJ_DJ_BLEND = false;
  window.pickNextAutoComposerGenre = () => genero;
  window.setAutoComposerGenre?.(genero, { apply: 'immediate' });
  Object.assign(estado, {
    autoComposerPendingGenre: null, autoComposerGenreManualLock: true, autoComposerLockedGenre: genero,
    autoComposerEnabled: true, autoComposerSongwriterMode: true, autoComposerSongLengthBars: 96,
    autoComposerLongFormBars: 96, playing: true, playbackStepCounter: 0,
  });
  try { window.setAutoComposerEnabled?.(true); } catch (e) { /* harness */ }
  try { window.applyAutoComposerGenreImmediate?.(genero); } catch (e) { /* harness */ }
  // La cara la elige el CONTADOR de canción: fijarlo en N-1 y rerollear (cara-pegada-09-14).
  // SIN CARA "ACTUAL" ANTES DEL REROLL (2026-09-29). Aplicar el género ya sortea una cara, y el sorteo
  // evita repetir la cara vigente: el reroll de aquí se la saltaba y caía en la SIGUIENTE de la bolsa.
  // Así una cara por género no se medía nunca (asiandub: tabla-step 0 de 12 canciones, bazar dos
  // veces). En la app cada canción evita la de la ANTERIOR, que es otra: la ciega era del arnés.
  try { estado.autoComposerSongRecipe = null; } catch (e) { /* harness */ }
  // CON EL NOMBRE CANÓNICO (2026-10-03): `dnb` es un alias que el motor traduce a `drumandbass` al fijar el género,
  // pero el reroll recibía el alias y no encontraba su familia de caras — el censo daba dnb sin cara y con el mismo
  // solista en todas, una canción que la app no toca nunca.
  try { estado.autoComposerSongCounter = numeroCancion - 1; window.rerollAutoComposerSongVariation?.(String(estado.autoComposerGenre || genero)); } catch (e) { /* harness */ }
  try { window.ensureAutoDjHandsFreeState?.({ forceSeed: true, seedBars: 96 }); } catch (e) { /* harness */ }
  try { window.ensureAutoDjArrangementSeed?.({ bars: 96 }); } catch (e) { /* harness */ }
  // LA CANCIÓN ENTERA (2026-11-11). Con 96 compases fijos el arnés cortaba las formas largas a mitad: hardcore (~160)
  // salía «plano, en bucle y sin respiro» en casi todas sus canciones y entera estaba bien — la medida acababa en la
  // subida, antes del break y del pico. `compases: 'entera'` graba lo que dura ESTA canción (su reloj de forma).
  // El reloj de la forma no está puesto hasta que suena el primer compás (antes vale 96 en todos): se lee al acabar ese.
  const cancionEntera = compases === 'entera';
  if (cancionEntera) compases = 400;
  const largoDeLaCancionEntera = () => {
    const reloj = window.getAutoComposerCycleClock?.();
    const largo = Number(reloj && reloj.totalBars) || Number(estado.autoComposerEffectiveCycleBars);
    return Number.isFinite(largo) && largo > 0 ? Math.max(32, Math.min(400, Math.round(largo))) : 96;
  };
  const receta = (window.getActiveSongRecipe?.() || estado.autoComposerSongRecipe || {});
  // El motor puede canonizar el nombre (alias): los lectores deben saber qué género sonó.
  const generoMotor = String(estado.autoComposerGenre || genero);

  // ESTADOS DEL AUTO DJ (2026-10-08): la misma canción salió distinta en 19 de 24 compases de forma
  // INTERMITENTE con el almacén igual; la sospecha es el freeze anti-saturación (intensidad 0,32 y arreglo
  // mínimo) saltando por el lag del planificador en una máquina caliente. Se graban los mensajes de estado
  // ("Auto DJ: freeze anti-saturación", "aligerando") para que la próxima vez la grabación lo diga sola.
  const estadosAutoDj = [];
  const refreshStatusOriginal = window.refreshAutoComposerStatus;
  if (typeof refreshStatusOriginal === 'function') {
    window.refreshAutoComposerStatus = function (mensaje, ...resto) {
      if (mensaje && estadosAutoDj.length < 200) estadosAutoDj.push(String(mensaje).slice(0, 120));
      return refreshStatusOriginal.call(this, mensaje, ...resto);
    };
  }
  const avisosConsola = [];
  const warnOriginal = console.warn;
  console.warn = function (...partes) {
    const texto = partes.map(String).join(' ');
    if (/desconocid|fallback|no existe|sin banco|unknown/i.test(texto)) avisosConsola.push(texto.slice(0, 200));
    return warnOriginal.apply(this, partes);
  };

  // RELOJ VIRTUAL (obligatorio): el limitador de pendiente del fader (FADER_SLEW) mide con
  // Date.now(). En un recorrido síncrono entre compases pasan milisegundos, así que un fader que
  // baja a 0 no vuelve a subir NUNCA y todo lo que calla en el groove sale "muerto" en el peak.
  // Cada compás avanza el reloj lo que dura un compás de verdad.
  const dateNowOriginal = Date.now;
  let relojVirtualMs = dateNowOriginal.call(Date);
  Date.now = () => relojVirtualMs;
  // La rampa de tempo (beginAutoComposerTempoRamp) mide con performance.now() y avanza desde el
  // scheduler, que aquí no corre: sin esto quedaba ACTIVA toda la canción y el tempo que respira se
  // apartaba desde el primer ciclo (TEMPO plano del compás 8 en adelante, que en vivo no pasa).
  // Continuo con el reloj de página (no un salto a la época): lo que el motor apuntó ANTES de grabar con
  // performance.now() real (último cambio de género, rampas, estadísticas) sigue siendo comparable, y
  // el asentamiento de 6 s tras cambiar de género dura ~2 compases como en vivo.
  const performanceNowOriginal = performance.now;
  const performanceAlEmpezar = performanceNowOriginal.call(performance);
  const relojVirtualAlEmpezar = relojVirtualMs;
  performance.now = () => performanceAlEmpezar + (relojVirtualMs - relojVirtualAlEmpezar);
  const porCompas = [];
  const percusionConBanco = {};
  // LAS IDEAS, DE LA CANCIÓN QUE SE PIDIÓ (2026-11-11). Se leían al acabar los compases grabados; si la canción dura
  // menos (hiphop 80 de 96), para entonces ya suena la siguiente y el plan era el de la canción n+1 mientras el evento
  // único seguía siendo el de la n: el lector `carta` acusaba IDEA-MUDA de una idea que sí había sonado, y la
  // canción siguiente salía con un evento que no era suyo. Ahora se fotografían en cada compás mientras el contador
  // de canción no cambia, y se guarda la última foto de ESA canción.
  const contadorDeLaCancionPedida = Number(estado.autoComposerSongCounter) || 0;
  let ideasDeLaCancionGrabada = null;
  // EL TEMA, IGUAL (2026-12-16). Se anotaba al final de la grabación: en deep house (~108 compases) y house (~124) la
  // canción pedida ya había acabado y lo anotado era el tema de la SIGUIENTE; tema-citado daba «sin citar» a un solista
  // que lo citaba al 88 %. Y va también en ALTURAS: los grados se cuentan sobre la escala viva, que con una pentatónica
  // no es la de siete notas con la que el lector mide al solista.
  let temaDeLaCancionGrabado = null;
  const fotoDelTema = () => {
    try {
      const partitura = window.PartituraDeCancion;
      const tema = partitura?.actual?.()?.tema;
      if (!tema || !Array.isArray(tema.compases)) return null;
      const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
      const alturas = typeof partitura.notasDelCompas === 'function'
        ? tema.compases.map((_compas, posicion) => (partitura.notasDelCompas(posicion, 72, intervalos, null) || []).map((nota) => nota.pitch)) : null;
      // El carácter del gancho de club (pedal, salto, hemiolia): una apuesta DECLARADA no es un defecto (lector melodia).
      const caracter = tema.origen === 'gancho de club' ? (window.ElectronicaQuePulsa?.ganchoDeClub?.caracter?.() || null) : (tema.caracter || null);   // en banda, la apuesta del estribillo («octava»)
      return { grados: tema.compases.map((compas) => compas.map((nota) => nota.grado)), alturas, caracter };
    } catch (e) { return null; }
  };
  const fotoDeLasIdeas = () => {
      const leer = (fn) => { try { return fn(); } catch (e) { return null; } };
      const plan = leer(() => window.PlanDeCancion?.actual?.());
      const cancionActual = Number(estado.autoComposerSongCounter) || 0;
      const inicio = plan && Number.isFinite(plan.inicio) ? plan.inicio : 0;
      return {
        eventosDelPlan: plan && Array.isArray(plan.eventos) ? plan.eventos.map((e) => ({ tipo: e.tipo, bar: Number(e.bar) - inicio, fase: e.fase || null })) : null,
        ideaDelCuerpo: plan ? (plan.ideaDelCuerpo || null) : null,
        // Dónde cae la idea del cuerpo (relativo) y dónde empieza esta canción en la grabación (2026-11-08): la ventana del
        // censo corta la última canción a medias, y una idea cuyo pico cae después del corte no es muda, es pendiente.
        ideaPico: plan && plan.ideaPico ? { desde: plan.ideaPico.desde - inicio, hasta: plan.ideaPico.hasta - inicio } : null,
        inicioDeLaCancion: inicio,
        // La forma (relativa al inicio) y el clímax: para saber DÓNDE cae cada idea y si dos se pisan (fase I3).
        segmentos: plan && Array.isArray(plan.segmentos) ? plan.segmentos.map((s) => ({ key: s.key, desde: s.desde - inicio, hasta: s.hasta - inicio })) : null,
        climaxEnBar: plan && Number.isFinite(plan.climaxEnBar) ? plan.climaxEnBar - inicio : null,
        ideaEnBar: plan && Number.isFinite(plan.ideaEnBar) ? plan.ideaEnBar - inicio : null,
        // I4: el timbre de una vez (relativo) y lo que hizo el arco de espacio.
        vozInvitada: plan && plan.vozInvitada ? Object.assign({}, plan.vozInvitada, { desde: plan.vozInvitada.desde - inicio, hasta: plan.vozInvitada.hasta - inicio }) : null,
        timbreUnico: plan && plan.timbreUnico ? Object.assign({}, plan.timbreUnico, { desde: plan.timbreUnico.desde - inicio, hasta: plan.timbreUnico.hasta - inicio }) : null,
        arco: leer(() => window.ArcoDeEspacio?.stats?.() || null),
        // I6: el viaje tonal de la canción (excursión o subida) — la excursión no deja evento en el plan.
        viajeTonal: leer(() => { const t = window.planTonalDeLaCancion?.(); return t ? { viaje: t.viaje, semitonos: t.semitonos } : null; }),
        cartaDeLlegada: leer(() => (window.BarajaDeSorpresas?.gobierna?.(estado.autoComposerGenre) ? (estado.__cartaDeLaCancion || null) : null)),
        premisa: leer(() => { const p = window.PremisaDeCancion?.deLaCancion?.(); return p ? (p.nombre || p.tipo || p.id || JSON.stringify(p).slice(0, 80)) : null; }),
        eventoUnico: leer(() => { const e = window.eventoUnicoDeLaCancion?.(); return e ? (e.tipo || e.variante || e.nombre || JSON.stringify(e).slice(0, 80)) : null; }),
        transgresion: leer(() => { const t = window.Transgresion?.deLaCancion?.(); return t ? (t.tipo || t.nombre || JSON.stringify(t).slice(0, 80)) : null; }),
        escalofrio: leer(() => { const c = window.Escalofrio?.cartaDeLaCancion?.(); return c ? { carta: c.carta, forma: c.forma, motivo: c.motivo } : null; }),
        cruce: leer(() => { const c = window.IdiomasCruzados?.cruceDeLaCancion?.(estado.autoComposerGenre, cancionActual); return c ? (c.tecnica || JSON.stringify(c).slice(0, 80)) : null; }),
        // `bar` es el compás que SONABA al marcar; si el gesto se escribió por adelantado en un clip, su compás va en
        // detalle.compas (el cruce de idiomas): ese es el que cuenta para saber dónde suena.
        disparados: leer(() => (window.TrazaDeGestos?.ultimas?.(600) || []).filter((g) => g.cancion === cancionActual).map((g) => ({
          nombre: g.nombre, fase: g.fase,
          bar: (g.detalle && Number.isFinite(Number(g.detalle.compas)) ? Number(g.detalle.compas) : g.bar) - inicio }))),
      };
  };
  try {
    // LA VUELTA DEL ARREGLO (2026-11-04, psytrance: a partir del compás ~104 NINGUNA pista melódica tenía notas, ni el
    // lead). En directo, al llegar al final del arreglo la siembra devuelve el cabezal al compás 0
    // (volverAlCompasCeroSinMoverLaCancion) y el reloj de la canción sigue. El arnés ponía el cabezal en el compás
    // ABSOLUTO cada vuelta, deshacía ese salto y buscaba los clips con el compás absoluto: pasado el arreglo (64-106
    // compases según el género) la siembra ya no creaba nada donde se miraba. Ahora el cabezal respeta la vuelta y los
    // clips se buscan en `compasDelArreglo`; `compas` sigue siendo el de la canción.
    let pasosRebobinados = 0;
    const sigueLaCancionPedida = () => (Number(estado.autoComposerSongCounter) || 0) === contadorDeLaCancionPedida;
    for (let compas = 0; compas < compases; compas += 1) {
      if (cancionEntera && compas === 1) compases = largoDeLaCancionEntera();
      if (sigueLaCancionPedida()) temaDeLaCancionGrabado = fotoDelTema() || temaDeLaCancionGrabado;
      if (sigueLaCancionPedida()) ideasDeLaCancionGrabada = fotoDeLasIdeas();   // lo sonado hasta el compás anterior
      const bpm = Number(estado.bpm || estado.tempo) || 120;
      relojVirtualMs += Math.round((60000 / bpm) * 4);
      try { window.updateAutoComposerTempoRamp?.(); } catch (e) { /* harness */ }
      // GÉNERO LIBRE (2026-11-09, la jam): lo que cambia de género A PROPÓSITO a mitad de canción (el relevo de la jam,
      // jam-session.js) no se puede medir si el arnés lo devuelve al de arranque cada compás. Knob __ARNES_GENERO_LIBRE.
      if (window.__ARNES_GENERO_LIBRE !== true) estado.autoComposerGenre = generoMotor;
      estado.playing = true;
      estado.playbackStepCounter = compas * PASOS - pasosRebobinados;
      estado.autoComposerTransportAbsoluteStep = compas * PASOS;
      // El salto puede darlo la siembra dentro del compás o el mantenimiento: se mira tras los dos.
      const atenderLaVuelta = () => {
        const cabezalEsperado = compas * PASOS - pasosRebobinados;
        const cabezalTrasElMotor = Math.max(0, Number(estado.playbackStepCounter) || 0);
        if (cabezalTrasElMotor < cabezalEsperado - PASOS / 2) pasosRebobinados += Math.round((cabezalEsperado - cabezalTrasElMotor) / PASOS) * PASOS;
      };
      try { window.runAutoComposerBar?.(); } catch (e) { /* harness */ }
      atenderLaVuelta();
      // CON EL COMPÁS DE LA CANCIÓN, COMO LO LLAMA RUN-BAR (2026-12-25). Se le pasaba el del arreglo, ya rebobinado, y de él
      // saca dónde empezó la ventana vigente (autoComposerWindowStartBar): pasada la vuelta la dejaba en 0, y todo lo que el refresco
      // de abajo escribía en ese compás creía estar en la primera (trance, sesión de 300: 50 compases con el reloj 207 atrás).
      try { window.runAutoDjBarMaintenance?.(compas); } catch (e) { /* harness */ }
      atenderLaVuelta();
      const compasDelArreglo = compas - pasosRebobinados / PASOS;
      if (compas % 4 === 0) { try { window.refreshAutoDjMelodicClipsUnified?.(); } catch (e) { /* harness */ } }
      if (control && compas === 8) {
        // Control negativo: se siembra en el MAPA, que manda sobre el canal (instrument-sync).
        const mapaOriginal = window.getGenreTrackInstrument;
        window.getGenreTrackInstrument = (generoPedido, pista) => (pista === 'pad' ? 'reese'
          : (pista === 'lead' ? 'instrumento-inventado-xyz' : mapaOriginal(generoPedido, pista)));
      }
      // CONTROL DE AFINACIÓN: desde el compás 8, la primera pista melódica con notas sube un
      // semitono en ese compás (se toca el clip del MOTOR, no la grabación). Si el lector
      // `afinacion` no lo caza, su vara está rota.
      // SOLO LO QUE ESTÁ EN EL ARREGLO (2026-10-11, house peak: el lector de fraseo leía un clip de solista HUÉRFANO
      // —ya fuera del arreglo— y enseñaba notas que no sonaban: Re5 repetido a 126 donde sonaba la frase en onda).
      // window.midiClips guarda también los clips reemplazados; se cuentan solo los que referencia el arreglo vivo.
      // Escape: window.__ARNES_TODOS_LOS_CLIPS = true (lo de antes).
      const clipsDelArreglo = ((window._arrangementState && window._arrangementState.arrangementState) || window.arrangementState || {}).clips || [];
      const idsEnElArreglo = new Set(clipsDelArreglo.map((clipDelArreglo) => clipDelArreglo && clipDelArreglo.midiClipId).filter(Boolean));
      const suenaEnElArreglo = (clip) => window.__ARNES_TODOS_LOS_CLIPS === true || !idsEnElArreglo.size || idsEnElArreglo.has(clip.id);
      if (control && compas >= 8) {
        const clipSembrado = Object.values(window.midiClips || {}).filter(suenaEnElArreglo).find((clip) => {
          const traza = clip.__compositionTrace || {};
          const pista = String(traza.trackId || clip.trackId || '');
          return pista && !PERCUSION.test(pista) && !/bass|bajo|drum/.test(pista) && Number.isFinite(Number(traza.startBar))
            && compasDelArreglo >= Number(traza.startBar) && (clip.notes || []).some((nota) => Math.floor(Number(nota.startStep) / PASOS) === compasDelArreglo - Number(traza.startBar));
        });
        if (clipSembrado) {
          const compasDelClip = compasDelArreglo - Number(clipSembrado.__compositionTrace.startBar);
          for (const nota of clipSembrado.notes) {
            if (Math.floor(Number(nota.startStep) / PASOS) !== compasDelClip || nota.__sembrada) continue;
            for (const campo of ['midi', 'pitch', 'note']) if (Number.isFinite(Number(nota[campo]))) nota[campo] = Number(nota[campo]) + 1;
            nota.__sembrada = true;
          }
        }
      }
      const notasPorPista = {};
      const sombrasPorPista = {};   // el grito de dark: suena y llena, pero no es nota de la voz (ver más abajo)
      const celdasPorPista = {};
      // NOTAS CON DURACIÓN Y VELOCITY (2026-09-22) para el lector de fraseo: [paso, altura, duración, velocity].
      const detallePorPista = {};
      const vistaDesincronizadaPorPista = {};
      // ¿EL ACOMPAÑAMIENTO ESCUCHÓ AL LEAD QUE SUENA? (2026-11-06, F5 y requisito §1.21 del plan): por pista, lo que dice
      // EnsembleListening.estadoDeLaEscucha del clip que suena. Lector `escucha-del-solista`.
      const escuchaPorPista = {};
      // LA RAÍZ QUE CADA CLIP CREE TENER (2026-09-22): __chordRootPerBar es la que usan sus
      // generadores. Si dos pistas que suenan juntas creen estar en acordes distintos, la banda
      // no va a una (newage: el colchón en La menor y el lead leyendo Fa). Lector `acorde`.
      const raizPorPista = {};
      const raizSegundaPorPista = {};   // la dominante de paso de la 2ª mitad (jazz), por pista
      // QUIÉN ESCRIBIÓ EL COMPÁS (2026-09-23): el generador de la traza del clip, por pista. Sin él, un
      // hallazgo ("el solista toca el tema +3 semitonos sobre Do") no dice a qué código ir.
      const generadorPorPista = {};
      for (const clip of Object.values(window.midiClips || {}).filter(suenaEnElArreglo)) {
        const traza = clip.__compositionTrace || {};
        const inicio = Number(traza.startBar);
        if (!Number.isFinite(inicio)) continue;
        const largo = Number(traza.durationBars) || Math.max(1, Math.ceil((Number(clip.length) || PASOS) / PASOS));
        if (compasDelArreglo < inicio || compasDelArreglo >= inicio + largo) continue;
        const pista = String(traza.trackId || clip.trackId || '');
        // LA PERCUSIÓN CON BANCO (2026-10-31): el arnés nació para la armonía y saltaba estas pistas, así que ningún
        // censo vio que metal-perc solo tocaba 4 de sus 14 golpes. Se cuenta qué altura (= qué golpe) pide cada pista.
        if (pista && PERCUSION.test(pista) && !/^(kick|snare|hihat|clap|drums)$/.test(pista)) {
          const banco = String(((estado.channels || {})[pista] || {}).instrument || '');
          const cuenta = percusionConBanco[pista + '@' + banco] || (percusionConBanco[pista + '@' + banco] = {
            pista, banco, manifest: ((window.INSTRUMENT_REAL_SAMPLER_BANKS || {})[banco] || {}).manifestUrl || null, alturas: {},
          });
          for (const nota of clip.notes || []) {
            if (Math.floor(Number(nota.startStep) / PASOS) !== compasDelArreglo - inicio) continue;
            const altura = Number(nota.midi ?? nota.pitch ?? nota.note);
            cuenta.alturas[altura] = (cuenta.alturas[altura] || 0) + 1;
          }
        }
        if (!pista || PERCUSION.test(pista)) continue;
        // EL GRITO DE DARK NO ES UNA NOTA DE LA VOZ (2026-11-21): en el clímax de dark cada tenida del lead lleva su sombra un
        // semitono arriba y más floja (MiedoDeDark.gritar, pedido el 09-29: «terror»), para que rasque. El motor ya la
        // exime (FuerteEsAcorde: `__grito`, que pone MiedoDeDark); las varas no la veían: el juez y el barrido daban dark
        // «DESAFINADO» (21,6 % fuera de escala, todo sombras) y «ROCE-TENIDO». Se graba la voz sin su sombra.
        const notasQueCantan = (clip.notes || []).filter((nota) => !(nota && nota.__grito));
        const notas = notasQueCantan.filter((nota) => Math.floor(Number(nota.startStep) / PASOS) === compasDelArreglo - inicio).length;
        if (notas) notasPorPista[pista] = (notasPorPista[pista] || 0) + notas;
        // …PERO SUENA (2026-11-22): al dejar de grabarla, el pico de dark «perdió» densidad (36 → 33 en espectral) y el lector
        // dramaturgia empezó a dar SIN-RESPIRO en dos caras que no habían cambiado. Las sombras se cuentan aparte: la
        // dramaturgia las suma a la densidad; afinación, roce y melodía siguen sin verlas.
        const sombras = (clip.notes || []).filter((nota) => nota && nota.__grito && Math.floor(Number(nota.startStep) / PASOS) === compasDelArreglo - inicio).length;
        if (sombras) sombrasPorPista[pista] = (sombrasPorPista[pista] || 0) + sombras;
        if (notas && traza.generator) generadorPorPista[pista] = String(traza.generator);
        if (notas) {
          const escucha = window.EnsembleListening && typeof window.EnsembleListening.estadoDeLaEscucha === 'function'
            ? window.EnsembleListening.estadoDeLaEscucha(clip, pista, inicio) : null;
          if (escucha) escuchaPorPista[pista] = escucha;
        }
        const raicesDelClip = Array.isArray(clip.__chordRootPerBar) ? clip.__chordRootPerBar : null;
        const raizDelClip = raicesDelClip ? Number(raicesDelClip[Math.min(compasDelArreglo - inicio, raicesDelClip.length - 1)]) : NaN;
        if (notas && Number.isFinite(raizDelClip)) raizPorPista[pista] = ((Math.round(raizDelClip) % 12) + 12) % 12;
        const segundasDelClip = Array.isArray(clip.__chordRootSegundaMitad) ? clip.__chordRootSegundaMitad : null;
        // El compás sin segundo acorde trae null y Number(null) es 0: se grababa un Do de segunda mitad que no existe (11-22).
        const segundaCruda = segundasDelClip ? segundasDelClip[Math.min(compasDelArreglo - inicio, segundasDelClip.length - 1)] : null;
        const segundaDelClip = segundaCruda === null || segundaCruda === undefined ? NaN : Number(segundaCruda);
        if (notas && Number.isFinite(segundaDelClip)) raizSegundaPorPista[pista] = ((Math.round(segundaDelClip) % 12) + 12) % 12;
        // CELDA DEL COMPÁS (2026-09-17): huella de lo que toca la pista en este compás —(paso,altura)
        // de cada nota, relativo al compás. Con esto se mide DESARROLLO fuera del directo: cuántas
        // celdas distintas tiene la canción y cuándo aparece material nuevo. El panel del directo lo
        // ve ("novedad 0 de 7 células"), los barridos no lo veían.
        if (notas) {
          const compasDelClip = compasDelArreglo - inicio;
          const huellaCelda = notasQueCantan
            .filter((nota) => Math.floor(Number(nota.startStep) / PASOS) === compasDelClip)
            .map((nota) => `${Number(nota.startStep) % PASOS}:${Number(nota.midi ?? nota.pitch ?? nota.note)}`)
            .sort().join(',');
          celdasPorPista[pista] = huellaCelda;
          // UN CLIP EN TICKS SE GRABA CON SU POSICIÓN EXACTA (2026-11-05, fase 2 de la resolución en ticks): un quinto
          // elemento con el inicio en pasos y su fracción (ResolucionDeClip.inicioEnTicks). Los lectores que leen los
          // cuatro primeros no cambian; en un clip de pasos —todos hoy— la fila es la de siempre. Y cuántas notas suyas
          // tienen la vista (startStep) desincronizada de sus ticks: lo vigila el lector `vista-de-ticks`.
          const resolucion = window.ResolucionDeClip;
          const clipEnTicks = Boolean(resolucion && resolucion.clipEnTicks && resolucion.clipEnTicks(clip));
          detallePorPista[pista] = notasQueCantan
            .filter((nota) => Math.floor(Number(nota.startStep) / PASOS) === compasDelClip)
            .map((nota) => {
              const fila = [Number(nota.startStep) % PASOS, Number(nota.midi ?? nota.pitch ?? nota.note),
                Math.max(1, Math.round(Number(nota.durationSteps ?? nota.duration) || 1)), Math.round(Number(nota.velocity) || 0)];
              if (clipEnTicks && Number.isFinite(Number(nota.startTick))) fila.push(resolucion.inicioEnTicks(nota, clip) / resolucion.TICKS_POR_PASO - compasDelClip * PASOS);
              return fila;
            });
          if (clipEnTicks) {
            const desincronizadas = resolucion.vistaDesincronizada(clip).filter((nota) => Math.floor(Number(nota.startStep) / PASOS) === compasDelClip).length;
            if (desincronizadas) vistaDesincronizadaPorPista[pista] = desincronizadas;
          }
        }
      }
      if (control && compas >= 8 && (estado.channels || {}).chords) estado.channels.chords.volume = 0;
      const pistas = {};
      for (const [pista, canal] of Object.entries(estado.channels || {})) {
        if (PERCUSION.test(pista)) continue;
        // Misma cadena que syncArrangementTrackInstrumentState: mapa del género > canal > genérico.
        const delMapa = String(window.getGenreTrackInstrument?.(generoMotor, pista) || '').trim();
        const tieneMapa = Boolean(delMapa && delMapa !== 'none');
        const instrumento = tieneMapa ? delMapa : String(canal.instrument || '');
        let resuelto = null;
        if (instrumento && typeof window.resolveInstrumentId === 'function') {
          const r = window.resolveInstrumentId(instrumento, { trackId: pista, genre: generoMotor });
          resuelto = { source: r.source, kind: r.kind, destino: r.bankKey || r.id };
        }
        let permiso = null;
        if (typeof window.densidadPermiteVoz === 'function') {
          try { permiso = Boolean(window.densidadPermiteVoz(pista, compasDelArreglo * PASOS)); } catch (e) { permiso = null; }
        }
        const volumen = Number(canal.volume);
        // CALLADA A PROPÓSITO (2026-11-18, juez: «pad 26-59 % mudo» en trance, techhouse, edm y psy). El colchón de
        // club calla en groove y build por política (colchon-por-excepcion.js, «el hueco es el género») y el director
        // sella 'descansa': un silencio pedido no es «compone y no suena». Se graba el sello o la política de la fase.
        let silencioBuscado = false;
        if (!(volumen > 0.01)) {
          try {
            if (typeof window.isChannelSilencioIntencional === 'function' && window.isChannelSilencioIntencional(pista)) silencioBuscado = true;
            const faseDelColchon = estado.autoComposerBandSection || estado.autoComposerMacroPhase || 'groove';
            if (!silencioBuscado && window.ColchonPorExcepcion && typeof window.ColchonPorExcepcion.acotar === 'function'
              && Number(window.ColchonPorExcepcion.acotar(String(estado.autoComposerGenre || ''), String(faseDelColchon), pista, 1)) <= 0.001) silencioBuscado = true;
          } catch (error) { silencioBuscado = false; }
        }
        pistas[pista] = {
          notas: notasPorPista[pista] || 0,
          sombras: sombrasPorPista[pista] || 0,
          volumen: Number.isFinite(volumen) ? volumen : 0,
          muted: canal.muted === true,
          silencioBuscado,
          tieneMapa, instrumento, resuelto, permiso,
        };
      }
      // Batería del compás: golpes en la rejilla viva × fader audible. El lector de dramaturgia la
      // necesita — en el club el contraste ES quitar y devolver el bombo, no las melódicas.
      const bateria = {};
      const rejillaBateria = {};
      for (const [pista, rejilla] of Object.entries(estado.patterns || {})) {
        if (!PERCUSION.test(pista) || !Array.isArray(rejilla)) continue;
        const canal = (estado.channels || {})[pista] || {};
        // La máscara por fase (drumPhaseGate) y el bombo fuera de los duros actúan AL DISPARAR,
        // no en la rejilla: sin pasarlos, el break de club parece llevar bombo.
        const bomboFueraDuro = pista === 'kick' && String(estado.autoComposerMacroPhase || '').toLowerCase() === 'break'
          && /^(hardtechno|industrial|gabber|hardcore|dark)$/.test(generoMotor);
        // La canción que se parte en dos escribe su batería golpe a golpe al sonar: calla golpes del patrón y pone otros.
        const suenaElGolpe = (golpe, paso) => {
          const golpeEscrito = window.CancionPartida?.golpe?.(pista, paso, compasDelArreglo * PASOS + paso) ?? null;
          if (golpeEscrito !== null) return Boolean(golpeEscrito);
          return (Number(golpe) > 0 || golpe === true) && (typeof window.drumPhaseGate !== 'function' || window.drumPhaseGate(pista, paso));
        };
        const golpes = bomboFueraDuro ? 0 : rejilla.slice(0, PASOS).filter((golpe, paso) => suenaElGolpe(golpe, paso)
          // LA BARAJA TAMBIÉN CALLA AL DISPARAR (v44, 2026-12-19): las cartas de subida y de pico y el cuerpo por secciones
          // (baraja-de-builds.js) vetan golpes en schedule-note; sin preguntarle, la batería parecía igual en todas las secciones.
          // Si la canción partida ya decidió el golpe, la baraja no opina (el mismo orden que en schedule-note).
          && (Boolean(window.CancionPartida?.golpe?.(pista, paso, compasDelArreglo * PASOS + paso))
            || window.BarajaDeBuilds?.golpe?.(pista, paso, compasDelArreglo * PASOS + paso) !== false)).length;
        const audible = Number(canal.volume) > 0.05 && canal.muted !== true;
        if (golpes && audible) bateria[pista] = golpes;
        // DÓNDE caen los golpes, no solo cuántos (2026-09-24, oído: «en country la batería va a otro
        // ritmo»). Con el recuento, un train beat y un four-on-the-floor de 4 golpes eran lo mismo.
        if (golpes && audible) {
          rejillaBateria[pista] = rejilla.slice(0, PASOS).map((golpe, paso) => (suenaElGolpe(golpe, paso) ? 'X' : '.')).join('');
        }
      }
      // Platos y toms de banda: van en state.rideSteps/crashSteps/tomSteps, no en la rejilla. Sin
      // esto el estribillo con ride (RIDE_EN_ESTRIBILLO: el charles pasa al pie) parecía perder la batería.
      const platoAudible = Number(((estado.channels || {}).hihat || {}).volume) > 0.05 && ((estado.channels || {}).hihat || {}).muted !== true;
      for (const [pista, campo] of [['ride', 'rideSteps'], ['crash', 'crashSteps'], ['tom', 'tomSteps']]) {
        const pasosDelPlato = Array.isArray(estado[campo]) ? estado[campo].slice(0, PASOS).filter(Boolean).length : 0;
        if (pasosDelPlato && platoAudible) bateria[pista] = pasosDelPlato;
        if (pasosDelPlato && platoAudible) rejillaBateria[pista] = estado[campo].slice(0, PASOS).map((golpe) => (golpe ? 'X' : '.')).join('');
      }
      // ARMONÍA VIGENTE EN ESTE COMPÁS (2026-09-22), para el lector `afinacion`. La misma vara que el
      // panel del directo: raíz = phraseRoot + keyShift y grados de gradosParaJuzgarAfinacion (la
      // madre de siete: juzgar contra una pentatónica convierte cada nota de paso en error). Grabarla
      // aquí, compás a compás, sustituye la línea de tiempo de 250 ms de melodic-tuning-audit.js.
      let armonia = null;
      try {
        const raiz = (Number(estado.autoComposerPhraseRoot) || 48) + (Number(estado.autoComposerKeyShift) || 0);
        const grados = typeof window.gradosParaJuzgarAfinacion === 'function' ? window.gradosParaJuzgarAfinacion('diagnostico') : null;
        const compositorDeBanda = window.BandComposer || window._autoDjBandComposer;
        const desplazamiento = compositorDeBanda && typeof compositorDeBanda.getBandChordOffsetForBar === 'function'
          ? Number(compositorDeBanda.getBandChordOffsetForBar(generoMotor, compas)) || 0 : 0;
        if (Array.isArray(grados) && grados.length >= 5) {
          armonia = {
            escala: String(estado.autoComposerScale || ''),
            clases: grados.map((grado) => (((raiz + grado) % 12) + 12) % 12),
            // OJO: es la TÓNICA + el desplazamiento de banda (getBandChordOffsetForBar). Fuera de banda es la tónica en todos
            // los compases, suene el acorde que suene. La raíz que sonó es `raizQueSuena` (abajo).
            raizAcorde: (((raiz + desplazamiento) % 12) + 12) % 12,
            // La escala que el motor da a la MELODÍA en este compás (puede no ser la madre): si un
            // solista cae fuera de `clases`, esto dice si fue él o la escala que le dieron.
            melodia: (() => {
              try {
                const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
                return Array.isArray(intervalos) ? intervalos.map((intervalo) => (((raiz + intervalo) % 12) + 12) % 12) : null;
              } catch (e) { return null; }
            })(),
          };
        }
      } catch (e) { /* sin armonía no se juzga: mejor un hueco que un número inventado */ }
      // LA RAÍZ QUE SONÓ (2026-12-18, v43): la de los clips de este compás, primero las pistas de acordes y si no la de
      // cualquiera; null si ninguna pista trae raíz. raizAcorde se quedaba fija toda la canción fuera de banda (house
      // soulful: 9 en todos los compases con los acordes en Fa-Do-Sol-La) y la leían las cartas y el color de conducción.
      if (armonia) {
        const deAcordes = ['chords', 'keys', 'synth_stab', 'pad', 'guitar_rhythm'].map((pista) => raizPorPista[pista]).find(Number.isFinite);
        // SIN ACORDES, EL BAJO ANTES QUE LA MELODÍA (2026-12-21, drumandbass:roller): en los compases sin pad, «cualquiera»
        // cogía la raíz del lead —que escribe sus frases sobre sus propios grados— y un vamp i-bVII con el reese y el
        // bass_synth en 0/10 salía como «6 raíces distintas». En el club sin acordes la armonía la dice el bajo.
        const delBajo = ['bass', 'bass_synth', 'reese', 'sub', 'bass_mid'].map((pista) => raizPorPista[pista]).find(Number.isFinite);
        const cualquiera = Object.values(raizPorPista).find(Number.isFinite);
        armonia.raizQueSuena = [deAcordes, delBajo, cualquiera].find(Number.isFinite) ?? null;
      }
      porCompas.push({
        bpm: Math.round(Number(estado.bpm || estado.tempo) || 0),   // tempo vigente en ESTE compás (2026-10-22, reggae: ¿quién aplasta el tempo de la cara?)
        // SWING VIGENTE (2026-10-29, lector cartas-de-idioma): el state.swing que get-step-timing aplica a los pasos impares.
        // Sin la plantilla de groove ni el balanceo del tema: la carta lo pide en % MPC y el lector lo convierte aproximado.
        swing: Number.isFinite(Number(estado.swing)) ? Number(estado.swing) : null,
        // …y el tresillo de la cara (2026-11-16), que get-step-timing aplica EN LUGAR del swing a la 2.ª corchea del pulso.
        tresillo: (estado.tresilloDeLaCara === null || estado.tresilloDeLaCara === undefined || !Number.isFinite(Number(estado.tresilloDeLaCara)))
          ? null : Number(estado.tresilloDeLaCara),   // null NO es 0: Number(null) daría «tresillo 0» a toda cara sin él
        armonia,
        // LA CLAVE DEL COMPÁS (2026-11-03, lector clave): los pasos de la son clave en este compás (clave-grid, el
        // reloj de dos compases que comparten montuno, claves y metales). null donde la clave no manda (otros géneros,
        // y cumbia, merengue, bachata y bolero).
        clave: (() => { try { return /^(salsa|latin)$/.test(generoMotor) && typeof window.getClaveStepsAtBar === 'function' && window.getClaveStepsAtBar.mandaLaClave?.() !== false ? window.getClaveStepsAtBar(compas) : null; } catch (e) { return null; } })(),
        bateria,
        rejillaBateria,
        celdas: celdasPorPista,
        notas: detallePorPista,
        vistaDesincronizada: vistaDesincronizadaPorPista,
        escucha: escuchaPorPista,
        // LOS ATAQUES QUE EL TEMA PREDICE PARA ESTE COMPÁS (2026-11-06, requisito §1.21): los pasos del compás del tema de la
        // partitura en la posición de este compás en el período (PeriodoDelSolista.posicionEnElPeriodo). Lector
        // `frase-predecible`: ¿se puede saber de antemano dónde ataca el solista?
        ataquesDelTema: (() => {
          try {
            const tema = window.PartituraDeCancion && window.PartituraDeCancion.actual().tema;
            const posicion = window.PeriodoDelSolista && typeof window.PeriodoDelSolista.posicionEnElPeriodo === 'function'
              ? window.PeriodoDelSolista.posicionEnElPeriodo(compasDelArreglo) : null;
            const delCompas = tema && Number.isFinite(posicion) ? tema.compases[((posicion % 8) + 8) % 8] : null;
            return Array.isArray(delCompas) ? delCompas.map((nota) => Math.round(Number(nota.paso))) : null;
          } catch (e) { return null; }
        })(),
        raices: raizPorPista,
        raicesSegundaMitad: raizSegundaPorPista,
        generadores: generadorPorPista,
        // ENERGÍA DEL COMPÁS (2026-09-22): lo que el motor cree que debe sentirse aquí. Los lectores
        // `arco` y la radiografía la cruzan con lo que SUENA (densidad, voces).
        energia: Number(estado.autoComposerEnergy),
        // LOS DOS CLÍMAX (2026-10-07, fase E2): song-shape decide el empuje de dinámica por una fracción fija
        // de su propio reloj; el plan de canción sitúa el clímax en la sección real de la forma (y ahí
        // disparan el tema, el drop y los risers). Se graban los dos para medir si coinciden.
        climaxDeLaForma: (() => { try { return typeof window.isSongClimax === 'function' ? !!window.isSongClimax() : null; } catch (e) { return null; } })(),
        climaxDelPlan: (() => { try { const plan = window.PlanDeCancion?.actual?.(); return plan && Number.isFinite(plan.climaxEnBar) ? plan.climaxEnBar : null; } catch (e) { return null; } })(),
        compasAbsoluto: (() => { try { return window.PlanDeCancion?.barActual?.() ?? null; } catch (e) { return null; } })(),
        // La segunda parte de la canción que se parte en dos: las cartas de idioma no la juzgan.
        trasElCorte: (() => { try { return Boolean(window.CancionPartida?.enLaSegundaParte?.(Math.floor((Number(state.playbackStepCounter) || 0) / window.STEPS))); } catch (e) { return false; } })(),
        // Los invitados del plan VIVOS en este compás ('pista:banco'): el plan se reconstruye si la forma se reajusta
        // a mitad de canción, y juzgar contra el plan final daba falsos «mudos» (lector carta, 10-15).
        invitados: (() => { try { return window.PlanDeCancion?.invitadosEn?.(window.PlanDeCancion.barActual()) || ''; } catch (e) { return ''; } })(),
        // Los dos relojes de canción, para cuadrarlos: el de song-shape (compás dentro de su canción / largo) y
        // el del plan (inicio absoluto / largo).
        relojDeLaForma: (() => { const forma = estado.autoComposerSongShape; return forma ? [forma.barInSong, forma.songBars] : null; })(),
        relojDelPlan: (() => { try { const plan = window.PlanDeCancion?.actual?.(); return plan ? [plan.inicio, plan.total] : null; } catch (e) { return null; } })(),
        intensidad: Number(estado.autoComposerIntensity),
        // EL GESTO DE FINAL que eligió la canción (2026-11-03, lector `final`): el lector lo cruza con lo que suena.
        gestoDeFinal: estado.autoComposerGestoDeFinal || null,
        emocion: String(estado.autoComposerSongEmotion || estado.autoComposerEmotion || ''),
        fase: String(estado.autoComposerMacroPhase || '?'),
        seccion: String(estado.autoComposerBandSection || ''),
        // La firma de sonido de la canción que suena (genre-synth-character.js, 12-18): brillo·forma·envolvente·movimiento.
        firmaDeSonido: (() => { try { const firma = window.applyGenreSynthCharacter?.firmaDeSonido?.(String(estado.autoComposerGenre || '').toLowerCase(), estado.autoComposerSongCounter); return firma ? firma.nombre : null; } catch (e) { return null; } })(),
        pistas,
      });
    }
  } finally { console.warn = warnOriginal; Date.now = dateNowOriginal; performance.now = performanceNowOriginal; }

  // Pistas que EXISTEN en el arreglo (clips por pista): distingue una pista ociosa de verdad
  // (se crea, se mezcla y sus clips están vacíos) de un canal residual del mezclador sin pista.
  const clipsPorPista = {};
  // Quién escribió (o vació a propósito) los clips de cada pista, según su traza de composición.
  const generadoresPorPista = {};
  const pisotonesPorPista = {};
  for (const clip of Object.values(window.midiClips || {})) {
    const traza = clip.__compositionTrace || {};
    const pista = String(traza.trackId || clip.trackId || '');
    if (!pista) continue;
    const generador = `${traza.generator || '?'}${traza.role ? ':' + traza.role : ''}`;
    const cuenta = generadoresPorPista[pista] || (generadoresPorPista[pista] = {});
    cuenta[generador] = (cuenta[generador] || 0) + 1;
    // Quién pisó a quién (2026-10-05, S3): cada escritor anterior con notas que este clip reescribió.
    for (const pisado of (traza.pisados || [])) {
      const relevo = `${pisado.generator || '?'} → ${traza.generator || '?'}`;
      const pisotones = pisotonesPorPista[pista] || (pisotonesPorPista[pista] = {});
      pisotones[relevo] = (pisotones[relevo] || 0) + 1;
    }
  }
  for (const clip of ((window._arrangementState && window._arrangementState.arrangementState) || window.arrangementState || {}).clips || []) {
    const pista = String(clip.trackId || '');
    if (pista) clipsPorPista[pista] = (clipsPorPista[pista] || 0) + 1;
  }
  const bancos = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
  const manifests = {};
  for (const fila of porCompas) {
    for (const datos of Object.values(fila.pistas)) {
      if (datos.resuelto && datos.resuelto.kind === 'real-bank' && bancos[datos.resuelto.destino]) {
        manifests[datos.resuelto.destino] = bancos[datos.resuelto.destino].manifestUrl || null;
      }
    }
  }
  return {
    genero, generoMotor, numeroCancion, compases,
    cara: receta.name || receta.subgenre || null,
    // LA FASE DE LA MISIÓN DE ÓRBITA (2026-12-18). En directo cada fase (despegue, crucero, anomalía, reentrada) elige sus
    // caras, y en la anomalía la base se ROMPE a propósito (tresillo/electro, «la avería que se baila»). Con la cara
    // FIJADA la fase sigue al contador de canciones: profunda salía con el bombo roto en la canción 2, cosa que en directo
    // no oye nadie. Se graba la fase y, recorriendo el contador, en qué fases suena esta cara en directo.
    misionDeOrbita: (() => {
      if (typeof window.getOrbitaMision !== 'function' || typeof window.orbitaRecetaParaCancion !== 'function') return null;
      try {
        const mision = window.getOrbitaMision();
        if (!mision) return null;
        const contadorReal = estado.autoComposerSongCounter;
        const fasesDeLaCara = new Set();
        try {
          for (let contador = 0; contador < 48; contador += 1) {
            estado.autoComposerSongCounter = contador;
            if ((window.orbitaRecetaParaCancion(contador) || {}).name === receta.name) fasesDeLaCara.add(window.getOrbitaMision().fase);
          }
        } finally { estado.autoComposerSongCounter = contadorReal; }
        return { fase: mision.fase, fasesDeLaCara: [...fasesDeLaCara] };
      } catch (error) { return null; }
    })(),
    bpm: Math.round(Number(estado.bpm || estado.tempo) || 0),
    // La canción que se parte en dos (cancion-partida.js, 2026-12-22): otro tempo y otra batería a mitad, a propósito.
    cancionPartida: (() => { try { const datos = window.CancionPartida?.informe?.(); return datos && datos.partida ? datos : null; } catch (e) { return null; } })(),
    forma: estado.autoComposerSongForm || null, // la silueta de la canción (variedad entre canciones de una misma cara)
    // La carta de break de la canción (rupturas-de-la-forma.js): sin · corto · medio · largo · doble · parada. Con «sin» y
    // «parada» la canción no tiene break a propósito (lector dramaturgia, 2026-12-16).
    cartaDeRuptura: (() => { try { return window.FormaPorSecciones?.cartaDeRuptura?.() || null; } catch (e) { return null; } })(),
    // El lead que la CARA declara: la única fuente fiable de quién es el solista (en ska va en `keys`).
    leadDeLaCara: receta.lead ? String(receta.lead) : null,
    // EL SOLISTA DE LA VUELTA (2026-12-18): en electrónica el solista rota por canción a propósito (aplicarSolistaDeLaVuelta,
    // reroll-song-variation.js) y entonces `receta.lead` —y con él leadDeLaCara de arriba— ya es la voz de la vuelta, no la
    // que la cara declara. Se graba la rotación para que el lector cartas-de-idioma no la cuente como timbre ajeno.
    solistaDeLaVuelta: receta.solistaDeLaVuelta ? String(receta.solistaDeLaVuelta) : null,
    leadDeclaradoPorLaCara: receta.leadDeLaCara ? String(receta.leadDeLaCara) : (receta.lead ? String(receta.lead) : null),
    generoConMapa: Boolean(window.GENRE_TRACK_INSTRUMENTS && window.GENRE_TRACK_INSTRUMENTS[generoMotor]),
    // El tema que PartituraDeCancion escribió para esta canción, en grados (2026-10-07, fase E1): el
    // lector tema-citado mide cuánto de lo que toca el solista deriva de él.
    // La foto es de la canción PEDIDA (ver fotoDelTema): al final de la grabación puede sonar ya la siguiente.
    temaEscrito: (temaDeLaCancionGrabado || fotoDelTema() || {}).grados || null,
    temaEnAlturas: (temaDeLaCancionGrabado || fotoDelTema() || {}).alturas || null,
    caracterDelGancho: (temaDeLaCancionGrabado || fotoDelTema() || {}).caracter || null,
    // ¿El tema vivo de song-theme salió de la partitura (fase E1) o se capturó del lead?
    // Dónde cayó la pasada del virtuoso (compás musical) y el clímax del plan en ese momento.
    pasadaDeVirtuoso: (() => { try { const datos = window.PasadaDeVirtuoso?.stats?.(); const plan = window.PlanDeCancion?.actual?.(); return datos ? { enCompas: datos.ultimaEnCompas ?? null, pasadas: datos.pasadas, climaxDelPlan: plan ? plan.climaxEnBar : null, registro: datos.registro || [] } : null; } catch (e) { return null; } })(),
    temaDeLaCancion: (() => { try { const info = window.songThemeInfo?.(); return info && info.tema ? (info.tema.dePartitura ? 'partitura' : (info.tema.escrito ? 'autor' : 'capturado')) : 'ninguno'; } catch (e) { return null; } })(),
    // LAS IDEAS DE LA CANCIÓN (2026-10-15, lector `carta`): qué gestos de los que hacen memorable una canción
    // DECLARÓ esta (plan, premisa, evento único, transgresión, escalofrío, cruce de idiomas) y cuáles DISPARARON
    // de verdad (TrazaDeGestos de esta canción, compás relativo al plan).
    // Si la canción pedida sigue sonando al acabar, la foto de ahora (con el último compás); si no, la última suya.
    ideasDeLaCancion: ((Number(estado.autoComposerSongCounter) || 0) === contadorDeLaCancionPedida || !ideasDeLaCancionGrabada) ? fotoDeLasIdeas() : ideasDeLaCancionGrabada,
    // LAS RAMPAS DEL FILTRO DE SECCIÓN (2026-11-03, lector `contratiempo-de-club`): compás, fase, destino y largo.
    viajesDelFiltro: (() => { try { return window.SectionFilterSweep?.viajes?.() || null; } catch (e) { return null; } })(),
    clipsPorPista, generadoresPorPista, pisotonesPorPista, percusionConBanco, knobs: knobs || {}, espia: (window.__espia || []).slice(0, 2000), porCompas, manifests, avisosConsola: [...new Set(avisosConsola)], estadosAutoDj: [...new Set(estadosAutoDj)],
  };
}

async function abrir({ puerto: puertoPedido = null, cache = true } = {}) {
  const puerto = puertoPedido || await pedirPuertoLibre();
  // stderr a una tubería: si python no puede escuchar (puerto ocupado), su error llega al mensaje en vez de perderse.
  const servidor = spawn('python3', ['scripts/dev-server-nocache.py', String(puerto)], { cwd: RAIZ, stdio: ['ignore', 'ignore', 'pipe'] });
  servidor.erroresAcumulados = '';
  servidor.stderr.on('data', (trozo) => { servidor.erroresAcumulados = (servidor.erroresAcumulados + trozo.toString()).slice(-4000); });
  let navegador = null;
  try {
    await esperarServidor(`http://127.0.0.1:${puerto}/index.html`, { procesoServidor: servidor, rutaLocalEsperada: path.join(RAIZ, 'index.html') });
    navegador = await puppeteer.launch({
      executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 0,
      // VENTANA DE ESCRITORIO (2026-09-24, paridad con el motor de Node): sin esto Chrome abre a 800×600
      // y applyMobileCleanGainStaging (innerWidth ≤ 980) aplicaba la mezcla de MÓVIL — máster 0,72,
      // menos compresión y fuzz, buses recortados —: todo render y toda sonda medían la mezcla del
      // teléfono, no la del ordenador donde escucha el usuario.
      defaultViewport: { width: 1440, height: 900 },
      // SIN GPU (2026-10-07): el arnés solo lee MIDI, pero la página anima su visualizador cada fotograma y
      // el proceso de GPU de Chrome sube su propia prioridad (se salta el nice): solo, llevaba el portátil
      // de 72 a 93 °C en segundos. Lo que se compone no depende de la GPU; la caché sigue valiendo.
      args: ['--no-sandbox', '--mute-audio', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--disable-gpu'],
    });
  } catch (error) { servidor.kill(); throw error; }
  // QUE NO QUEDE NADA VIVO SI ME MATAN (2026-09-22). El arnés no manejaba señales: al cortar una
  // medición con un timeout o un pkill, moría Node y el ÁRBOL DE CHROME seguía huérfano —y sus
  // renderers siguen girando el motor de audio—. Medido: 167 procesos vivos, dos de ellos gastando
  // más de un núcleo cada uno durante una hora, con la máquina del usuario a 95 °C. Ahora cualquier
  // salida (normal, Ctrl-C, SIGTERM del timeout o excepción) cierra navegador y servidor.
  let yaCerrado = false;
  const cerrarTodo = () => {
    if (yaCerrado) return;
    yaCerrado = true;
    try { if (navegador && navegador.process()) navegador.process().kill('SIGKILL'); } catch (e) { /* ya no está */ }
    try { servidor.kill(); } catch (e) { /* ya no está */ }
  };
  process.on('exit', cerrarTodo);
  for (const senal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(senal, () => { cerrarTodo(); process.exit(130); });
  }
  process.on('uncaughtException', (error) => { cerrarTodo(); throw error; });

  const huella = cache ? huellaDelCodigo() : null;
  const carpetaCache = huella ? path.join(RAIZ, 'reportes', 'cache', 'arnes', huella) : null;

  // Página nueva por canción: nada heredado entre caras ni géneros (trampa del harness 09-16).
  async function abrirPagina({ limpiarAlmacen = false, consulta = '', antesDeCargar = '' } = {}) {
    const pagina = await navegador.newPage();
    await pagina.setBypassServiceWorker(true);
    // ANTES DE CARGAR (2026-10-13, vara de la cadena en marcha): código que corre antes que ningún script de la app.
    // Los espías que envuelven funciones de un namespace tienen que estar ahí: el monolito las DESESTRUCTURA al cargar
    // y envolverlas después no cambia la referencia que él guardó.
    if (antesDeCargar) await pagina.evaluateOnNewDocument(antesDeCargar);
    // ALMACÉN LIMPIO (2026-10-08): las páginas de un mismo navegador comparten localStorage, y lo que una
    // canción deja (contador, memorias, tier) lo lee la siguiente. Para aislar ese efecto se borra ANTES
    // de que corra ningún script de la app.
    // `true` borra todo; una lista de claves borra solo esas (para atribuir cuál cambia la canción).
    if (limpiarAlmacen) {
      await pagina.evaluateOnNewDocument((claves) => {
        try {
          if (claves && Array.isArray(claves.conservar)) {   // borrar todo MENOS estas (¿cuál sola basta?)
            Object.keys(localStorage).filter((clave) => !claves.conservar.includes(clave)).forEach((clave) => localStorage.removeItem(clave));
          } else if (Array.isArray(claves)) claves.forEach((clave) => localStorage.removeItem(clave));
          else { localStorage.clear(); sessionStorage.clear(); }
        } catch (e) { /* privado */ }
      }, (Array.isArray(limpiarAlmacen) || (limpiarAlmacen && typeof limpiarAlmacen === 'object')) ? limpiarAlmacen : null);
    }
    // EL POOL DE PROGRESIONES APRENDIDAS, SEMBRADO (2026-10-07). Se muestrea AL CARGAR el modelo de
    // acordes con el Math.random compartido, en un momento que depende de la red: la misma canción
    // grabada dos veces salía con otra progresión (bajo distinto en 41-57 de 64 compases en house, dos
    // «familias» de raíces con el azar sembrado). La vara de la huella lo arregló el 10-06 para sí; el
    // arnés —variedad, lectores, censo— seguía midiendo con ese ruido. Misma semilla que el motor de
    // Node y la huella: no cambia qué progresiones pueden salir, solo hace reproducible cuáles salen.
    await pagina.evaluateOnNewDocument(() => { window.LEARNED_PROGRESSIONS_SEED = 20260916; });
    // Dos minutos y no los 30 s por defecto: con un núcleo y nice 19 (máquina caliente, 2026-10-07)
    // cargar los ~850 scripts pasaba de 30 s y el mapa de 66 géneros se caía al abrir.
    // `consulta`: parámetros de la URL (p. ej. 'g=house&n=1', un enlace de canción) para medir lo que hace la app con ellos.
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html${consulta ? `?${consulta}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await pagina.waitForFunction(() => window.state && typeof window.runAutoComposerBar === 'function', { timeout: 90000 });
    return pagina;
  }
  // EL MISMO PUNTO DE PARTIDA QUE EL MOTOR (2026-10-08). La misma canción grabada dos veces en el mismo
  // navegador cambiaba la batería en 57 de 64 compases, con cifras IDÉNTICAS entre tandas: orden, no azar.
  // Era esto: el modelo de groove aprendido gobierna el beat el 85 % de los compases (LEARNED_DRUMS_CHANCE)
  // pero solo si ya está cargado (symbolic-composer: sin modelo listo, tabla fija). La primera página lo
  // pedía en frío y componía con la tabla; la segunda lo tenía en caché y componía con el modelo. Lo mismo
  // con el kit real (state.realDrumsEnabled decide patrones y relleno). Motor.preparar ya espera a bancos,
  // kit y modelos y es lo que usa la huella y check:motor: se llama aquí, UNA vez por página, y el arnés
  // arranca donde arranca el motor. Sin Motor (página vieja) se graba como antes.
  async function prepararComoElMotor(pagina, genero) {
    try {
      return await pagina.evaluate(async (generoPedido) => {
        if (!window.Motor || typeof window.Motor.preparar !== 'function') return { sinMotor: true };
        return window.Motor.preparar(generoPedido);
      }, genero);
    } catch (error) { return { error: String(error && error.message || error) }; }
  }

  return {
    huella,
    async listaGeneros() {
      const pagina = await abrirPagina();
      try {
        return await pagina.evaluate(() => {
          const lista = window.AUTO_COMPOSER_GENRES || Object.keys(window.AUTO_COMPOSER_GENRE_PATTERNS || {});
          return Array.isArray(lista) ? lista.slice() : Object.keys(lista || {});
        });
      } finally { await pagina.close(); }
    },
    // ALMACÉN LIMPIO POR DEFECTO (2026-10-08). Cazado con esta misma opción: la misma canción grabada dos
    // veces en el mismo navegador cambiaba la batería en 23 de 24 compases y el bajo en 19, y bastaba UNA
    // clave heredada —`neon-grid-arrangement-v1`, el arreglo que la primera página guardó al componer— para
    // reproducirlo entero: la segunda arrancaba con los clips de la anterior y el autocompositor sembraba
    // alrededor. Con el almacén limpio, 0/24 en cuatro grabaciones. El arnés mide lo que el motor decide
    // para (género, canción), así que arranca siempre de cero; `limpiarAlmacen: false` reproduce el efecto.
    // `antesDeCargar` (código) y `recoger` (expresión evaluada tras grabar, va a grabacion.recogido): ver abrirPagina.
    async grabar({ genero, numeroCancion = 1, compases = 96, control = false, knobs = {}, espia = '', limpiarAlmacen = true, consulta = '', antesDeCargar = '', recoger = '' }) {
      const knobsSinConectar = avisarSiElKnobEstaMuerto(knobs);
      const sufijoKnobs = Object.keys(knobs).length ? `-${criptografia.createHash('sha1').update(JSON.stringify(knobs)).digest('hex').slice(0, 8)}` : '';
      // Sin `recoger` (2026-11-20): la grabación cacheada traía la recogida de quien la grabó primero, no la que se pide ahora.
      const archivo = carpetaCache && !control && !espia && !antesDeCargar && !recoger && limpiarAlmacen === true && !consulta ? path.join(carpetaCache, `${genero}-${numeroCancion}-${compases}${sufijoKnobs}.json`) : null;
      if (archivo && fs.existsSync(archivo)) return { ...JSON.parse(fs.readFileSync(archivo, 'utf8')), deCache: true };
      const pagina = await abrirPagina({ limpiarAlmacen, consulta, antesDeCargar });
      try {
        const preparacion = await prepararComoElMotor(pagina, genero);
        // AZAR SEMBRADO (2026-10-08). Con la página ya preparada igual, la misma canción seguía cambiando la
        // batería en 31/32 compases: el arnés nunca sembró Math.random y el gestor de variación de batería
        // captura su semilla al cargar. Motor.sembrar hace las dos cosas (lo mismo que Motor.componer y la
        // huella). Semilla por género y nº de canción: canciones distintas siguen siendo distintas.
        await pagina.evaluate((generoPedido, numero) => {
          if (!window.Motor || typeof window.Motor.sembrar !== 'function') return;
          const semilla = (typeof window.Motor.fnv1a === 'function' ? window.Motor.fnv1a(`${generoPedido}#${numero}`) : 20260916 + numero) >>> 0;
          window.Motor.sembrar(semilla);
        }, genero, numeroCancion);
        const grabacion = await pagina.evaluate(grabarEnLaPagina, genero, numeroCancion, compases, control, knobs, espia);
        grabacion.preparacion = preparacion;   // queda EN la grabación: si el kit o un modelo no llegó, se ve
        if (recoger) grabacion.recogido = await pagina.evaluate(recoger);
        if (knobsSinConectar.length) grabacion.knobsSinConectar = knobsSinConectar;   // queda EN la grabación: el aviso sobrevive al scroll
        // Una grabación con modelos o bancos que no llegaron a tiempo es de una máquina caliente, no del código: no se guarda
        // (2026-11-03), o todos los censos siguientes la heredarían como «(caché)» mientras no cambie el código.
        const preparadaAMedias = Boolean(preparacion && (preparacion.error || (Array.isArray(preparacion.faltan) && preparacion.faltan.length) || preparacion.modelosListos === false));
        if (archivo && !preparadaAMedias) { fs.mkdirSync(carpetaCache, { recursive: true }); fs.writeFileSync(archivo, JSON.stringify(grabacion)); }
        return grabacion;
      } finally { await pagina.close(); }
    },
    async cerrar() {
      if (navegador) await navegador.close().catch(() => {});
      servidor.kill();
      yaCerrado = true;
      process.off('exit', cerrarTodo);
    },
  };
}

// KNOBS QUE NO EXISTEN (2026-09-22). Atribuir apagando una autoridad solo vale si el interruptor
// está CONECTADO. `window.BASS_LINE_GEN = false` está documentado en la cabecera de
// bass-line-generator.js desde siempre y no se lee en ninguna parte: apagarlo no cambia una nota,
// y quien mida con él concluirá "no es el generador" siendo mentira — me pasó cazando el bajo de
// funk. El repo ya sabía de 55 knobs así (check:knobsmuertos), pero ese censo vive en un guardián
// que nadie corre en mitad de una atribución. Aquí se avisa en el momento de usarlo.
const RUTA_KNOBS_MUERTOS = path.join(RAIZ, 'scripts/audit/knobs-muertos-baseline.json');
let knobsMuertos = null;
function avisarSiElKnobEstaMuerto(knobs) {
  if (!knobs || !Object.keys(knobs).length) return [];
  if (knobsMuertos === null) {
    try { knobsMuertos = new Set(JSON.parse(fs.readFileSync(RUTA_KNOBS_MUERTOS, 'utf8'))); }
    catch (error) { knobsMuertos = new Set(); }   // sin baseline no se avisa, pero tampoco se rompe
  }
  const muertos = Object.keys(knobs).filter((nombre) => knobsMuertos.has(nombre));
  for (const nombre of muertos) {
    console.warn(`[arnés] OJO: window.${nombre} está en knobs-muertos-baseline.json — NADIE lo lee.`);
    console.warn('[arnés] Apagarlo no cambiará nada, y eso NO significa que su mecanismo no sea el dueño.');
  }
  return muertos;
}

module.exports = { abrir, huellaDelCodigo, avisarSiElKnobEstaMuerto, RAIZ };

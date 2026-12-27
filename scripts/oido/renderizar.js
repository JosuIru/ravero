#!/usr/bin/env node
/**
 * OÍDO ARTIFICIAL — paso 1: renderizar canciones del motor a WAV.
 * ============================================================================
 * El asistente no oye. Esto le da material para "oír por medida": renderiza con
 * el motor REAL (exportarCancionOffline sobre OfflineAudioContext, el mismo
 * camino que el export del usuario) y deja WAV en disco para que
 * scripts/oido/analizar.py los describa (descriptores + CLAP).
 *
 * Pensado para A/B CALIBRADOS: misma semilla, misma canción, y lo único que
 * cambia es un knob (--overrides). Así la diferencia es la del knob y no el
 * ruido entre canciones.
 *
 * ⚠️ NO LO CORRAS MIENTRAS ESCUCHAS EN DIRECTO: Chrome headless a toda
 * velocidad roba CPU al AudioContext del directo (dropouts ya cazados).
 *
 * Uso:
 *   node scripts/oido/renderizar.js --generos=house,techno --segundos=40 --semilla=7 --etiqueta=base
 *   node scripts/oido/renderizar.js --generos=house --semilla=7 --etiqueta=sin-seria \
 *        --overrides='{"DIRECCION_SERIA":false}'
 * Salida: reportes/oido/wav/<etiqueta>/<genero>-s<semilla>.wav
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const puppeteer = require('puppeteer-core');
const { esperarTurno } = require('./comun');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
const GENEROS = String(valorDeArgumento('generos', 'house')).split(',').map((g) => g.trim()).filter(Boolean);
const SEGUNDOS = Math.max(5, Math.min(180, Number(valorDeArgumento('segundos', '40')) || 40));
// --desde=segundos: el tramo que se GUARDA y se mide empieza ahí. El export siempre compone desde el
// compás 0 —la canción tiene que llegar a su clímax de verdad—, así que se renderiza desde+segundos y
// se recorta. Sin esto todo WAV era INTRO (medido 09-10: intro = 0-14 % de la canción; 45 s de house
// eran intro + arranque del groove, 30 s de ambient intro entera) y el usuario oyó "todo baladas".
// OJO: con --desde, `buses` (--stems) y lo que cuente una --sonda son de la canción ENTERA, no del tramo.
const DESDE = Math.max(0, Number(valorDeArgumento('desde', '0')) || 0);
const SEGUNDOS_A_COMPONER = Math.min(420, DESDE + SEGUNDOS);
const SEMILLA = Number(valorDeArgumento('semilla', '7')) >>> 0 || 7;
const ETIQUETA = valorDeArgumento('etiqueta', 'base').replace(/[^\w.-]/g, '_');
const OVERRIDES = JSON.parse(valorDeArgumento('overrides', '{}'));
// --de-golpe: componer la canción entera antes de renderizar (3× más lento: 60 s tardan 265 s en vez
// de 80). Solo para A/B que comparan la onda muestra a muestra: por trozos las notas y el nivel son
// los mismos pero la onda difiere entre renders (ver `porTrozos` en offline-song-export.js).
const DE_GOLPE = process.argv.includes('--de-golpe');
// --solo=pista: bounce de UNA pista (soloPista del export) para medir el componente, no el sistema.
const PISTA_SOLA = valorDeArgumento('solo', '');
// --tras-cargar='<js>': código que se ejecuta con la app cargada, justo antes de exportar. Para
// A/B que no son un global suelto (mutar una tabla, p. ej. una ventana de registro). Lo que
// devuelva queda en el json como PRUEBA de que llegó.
const CODIGO_TRAS_CARGAR = valorDeArgumento('tras-cargar', '');
// --cambios='{"pad":"erhu"}': cambia el instrumento de una pista, como la "canción en vivo" de
// referencias-sonido.html (2026-09-24): se interpone en window.triggerInstrumentOneShotAt, pliega
// la nota por octavas a la tesitura del nuevo y precarga su banco. Sin tocar el código del motor.
// El json guarda, por pista, cuántas notas se cambiaron y por qué RUTA sonaron (muestras, sinte o
// reserva): un render que dice "erhu" y sonó el sinte de reserva no puede pasar por bueno.
const CAMBIOS = JSON.parse(valorDeArgumento('cambios', '{}'));
// --cara=nombre: fija la CARA del género (receta de canción: bruma, luminoso…). Cada género tiene
// varias y suenan muy distintas; sin fijarla, la cara la sortea el export ANTES de resembrar, con
// el azar que el arranque ya gastó según el reloj → un A/B puede comparar dos caras sin saberlo.
// Se aplica como override de `__forceSongRecipe` (lo que hace el selector de cara del AutoDJ).
const CARA = valorDeArgumento('cara', '');
const OVERRIDES_EFECTIVOS = CARA ? { ...OVERRIDES, __forceSongRecipe: CARA } : OVERRIDES;
// --stems: exporta también los buses ANTES del máster (drums, music) y guarda su rms en el json.
// --guardar-stems (con --stems): además deja los WAV de cada bus junto al máster (<género>-s<semilla>-drums.wav).
// Para medir NIVELES hace falta: el máster (compresor + limitador) y el lazo de loudness por
// medidor igualan cualquier bounce hacia el mismo pico (medido 09-10: pad solo y mezcla entera
// salían ambos a pico 0,82-0,84 y un pad −3 dB bajaba −0,3 dB). Combínalo con
// --overrides='{"AUTODJ_METER_LOUDNESS":false}' para que el lazo no compense el cambio.
const CON_STEMS = process.argv.includes('--stems');
// --sonda='<js>': código que se evalúa DESPUÉS del render; lo que devuelva va al json como `sonda`.
// Es la prueba de que un A/B cambió lo que dice cambiar (p. ej. voces que construyó el wavetable):
// --tras-cargar prueba que el knob se puso, --sonda que llegó a sonar.
const CODIGO_SONDA = valorDeArgumento('sonda', '');
// --notas: guarda en el json (`notas`) las notas que SONARON en este WAV, clip a clip: { pista, inicio (compás), compases,
// seccion, generador, notas: [[paso en el clip, altura, duración, fuerza]] }. Para puntuar exactamente lo que el usuario va a
// oír (2026-12-01): el enlace en directo y el arnés no componen nota a nota lo mismo que el export, y un render de una sola
// pista tampoco es idéntico al de la banda. Se apunta cada clip MIENTRAS se compone, envolviendo runAutoComposerBar, porque
// window.midiClips olvida los viejos (al acabar un render de 3 min solo queda la segunda mitad); vale la última versión
// escrita antes de que su compás suene. Lo leen scripts/eval/melodia-contra-lo-real.js --renders y scripts/oido/comparar-solista.js.
const CON_NOTAS = process.argv.includes('--notas');
// --antes-de-componer='<js>': código que corre DENTRO del gancho antesDeComponer del export, o sea
// después del sorteo de la canción y justo antes del bucle de pasos. Es el sitio para saltar a un
// punto de la canción sin componer lo anterior: p. ej.
//   --antes-de-componer='window.state.autoComposerDesplazamientoDeCancion = 71'
// pone la canción en su compás 71 (clímax de 96) desde el primer paso. 30 s de clímax pasan de
// componer 176 s a componer 30 (medido 09-10: un clímax de house tardaba 13-40 min). Vale para
// comparar TIMBRE entre A y B; no para juzgar la forma, porque el clímax no llega desde su build.
const CODIGO_ANTES_DE_COMPONER = valorDeArgumento('antes-de-componer', '');

// --cancion=N: renderiza la canción número N del género, no siempre la primera.
// POR QUÉ EXISTE (2026-09-14): la CARA la sortea `pickSongRecipe` dentro del reroll, y el reroll
// lo dispara run-bar.js al CRUZAR el largo de una canción (96-128 compases). Un export de 45 s
// son ~20 compases: nunca cruza esa frontera, así que todo render salía con la cara que dejó el
// reroll inicial (contador 0) — country SIEMPRE bluegrass, house siempre soulful, celta siempre
// pipe-march, en los ~25 renders de aquella sesión. Cambiar `--semilla` no lo arregla: la semilla
// no elige cara. Medido: con esto, tres canciones seguidas de country dan balada-carretera,
// honky-tonk y balada-carretera — la radio SÍ rota, era la vara la que medía una sola cara.
// Úsese siempre que se mida VARIEDAD entre canciones (eval:variedadreal); para comparar un knob
// A/B sigue valiendo el render normal, que así fija la canción y no mete otra variable.
const NUMERO_DE_CANCION = valorDeArgumento('cancion', '');

const DESTINO = path.join(RAIZ, 'reportes', 'oido', 'wav', ETIQUETA);

const TIPOS_MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.flac': 'audio/flac' };

function arrancarServidor() {
  return new Promise((resolver) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let rutaRelativa = decodeURIComponent(peticion.url.split('?')[0]);
      if (rutaRelativa === '/') rutaRelativa = '/index.html';
      const fichero = path.join(RAIZ, rutaRelativa);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        respuesta.writeHead(404); respuesta.end('not found'); return;
      }
      respuesta.writeHead(200, { 'Content-Type': TIPOS_MIME[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolver(servidor));
  });
}

const esperar = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));

// Chrome escribe primero un .crdownload: se espera a que el WAV deje de crecer.
// Con stems llegan varios WAV (master, drums, music): se espera al que case con `patron`.
async function esperarDescarga(carpeta, yaVistos, patron = /\.wav$/i, tiempoMaximoMs = 600000) {
  const inicio = Date.now();
  while (Date.now() - inicio < tiempoMaximoMs) {
    const nuevos = fs.readdirSync(carpeta).filter((f) => patron.test(f) && !yaVistos.has(f));
    if (nuevos.length) {
      const completo = path.join(carpeta, nuevos[0]);
      const tamanoAntes = fs.statSync(completo).size;
      await esperar(600);
      if (fs.statSync(completo).size === tamanoAntes && tamanoAntes > 1024) return completo;
    }
    await esperar(400);
  }
  return null;
}

(async () => {
  // TURNO compartido entre sesiones (comun.js): dentro de una tanda los renders hijos comparten grupo.
  await esperarTurno(`render ${GENEROS.join(',')} "${ETIQUETA}"`);
  fs.mkdirSync(DESTINO, { recursive: true });
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador = null;
  let fallos = 0;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      // VENTANA DE ESCRITORIO (2026-09-24, paridad con el motor de Node): sin esto Chrome abre a 800×600
      // y applyMobileCleanGainStaging (innerWidth ≤ 980) aplicaba la mezcla de MÓVIL — máster 0,72,
      // menos compresión y fuzz, buses recortados —: todo render y toda sonda medían la mezcla del
      // teléfono, no la del ordenador donde escucha el usuario.
      // --ancho=N lo cambia (p. ej. --ancho=400 para oír la mezcla de móvil).
      defaultViewport: { width: Number(valorDeArgumento('ancho', '1440')) || 1440, height: 900 },
      // El render de 45 s de trance pasa de los 180 s por defecto del protocolo si la
      // máquina está ocupada. Con --desde en el clímax (≈3 min de canción) y 5 renders en
      // paralelo se pasaron de 15 min los cinco a la vez (09-10): 45 min antes de darlo por colgado.
      protocolTimeout: 2700000,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    console.log(`OÍDO · render "${ETIQUETA}" — ${GENEROS.join(', ')} × ${SEGUNDOS}s · semilla ${SEMILLA}`);
    if (Object.keys(OVERRIDES).length) console.log('  overrides:', JSON.stringify(OVERRIDES));

    // Una página NUEVA por género: la semilla y los overrides se aplican antes de cargar
    // la app, así el género N no hereda el estado (ni el PRNG gastado) del N-1.
    for (const genero of GENEROS) {
      // EL WAV VIEJO SE BORRA ANTES (2026-11-03): si este render falla, el de una tanda anterior —otro código— seguía en la
      // carpeta y bandas.py lo comparaba como si fuera de ahora.
      const destinoPrevisto = path.join(DESTINO, `${genero}${CARA ? '-' + CARA : ''}${PISTA_SOLA ? '-' + PISTA_SOLA : ''}${NUMERO_DE_CANCION !== '' ? '-c' + NUMERO_DE_CANCION : ''}-s${SEMILLA}.wav`);
      for (const viejo of [destinoPrevisto, destinoPrevisto.replace(/\.wav$/, '.json')]) fs.rmSync(viejo, { force: true });
      const descargas = fs.mkdtempSync(path.join(os.tmpdir(), 'oido-render-'));
      const pagina = await navegador.newPage();
      pagina.on('pageerror', (error) => console.error('  [página]', error.message));
      const sesionCdp = await pagina.target().createCDPSession();
      await sesionCdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: descargas });
      await pagina.evaluateOnNewDocument((semilla, overrides) => {
        let estadoPrng = (Number(semilla) >>> 0) || 1;
        // Resembrar justo antes de exportar: el arranque (bancos, timers, AutoDJ) gasta azar en
        // cantidades que dependen del reloj, y sin esto el MISMO render con la MISMA semilla daba
        // otra tonalidad (trance C# menor → E mayor, medido en el control negativo 2026-09-10).
        window.__resembrarOido = () => { estadoPrng = (Number(semilla) >>> 0) || 1; };
        Math.random = function () {
          estadoPrng = (estadoPrng + 0x6D2B79F5) >>> 0;
          let mezcla = estadoPrng;
          mezcla = Math.imul(mezcla ^ (mezcla >>> 15), mezcla | 1);
          mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
          return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
        };
        for (const [clave, valor] of Object.entries(overrides || {})) window[clave] = valor;
      }, SEMILLA, OVERRIDES_EFECTIVOS);

      process.stdout.write(`  ${genero.padEnd(14)} `);
      await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 120000 });
      await esperar(5000);
      // Los overrides se repiten tras la carga: algún módulo asigna su default al arrancar.
      await pagina.evaluate((overrides) => {
        for (const [clave, valor] of Object.entries(overrides || {})) window[clave] = valor;
      }, OVERRIDES_EFECTIVOS);

      if (CON_NOTAS) {
        await pagina.evaluate(() => {
          window.__notasQueSonaron = {};
          const compositorOriginal = window.runAutoComposerBar;
          window.runAutoComposerBar = function compositorQueApunta(...argumentos) {
            const resultado = compositorOriginal.apply(this, argumentos);
            const compasQueSuena = Number(window.state.autoComposerBarEnCancion);
            for (const clip of Object.values(window.midiClips || {})) {
              const traza = clip.__compositionTrace || {};
              const pista = traza.trackId || clip.trackId;
              const inicio = Number(traza.startBar);
              if (!pista || !Number.isFinite(inicio)) continue;
              const clave = `${pista}@${inicio}`;
              if (window.__notasQueSonaron[clave] && compasQueSuena > inicio + (Number(traza.durationBars) || 1)) continue;
              window.__notasQueSonaron[clave] = {
                pista, inicio, compases: traza.durationBars, seccion: traza.arrangementSection || traza.section || '', generador: traza.generator || '',
                notas: (clip.notes || []).map((nota) => [nota.startStep, nota.pitch, nota.durationSteps, nota.velocity]),
              };
            }
            return resultado;
          };
        });
      }
      let resultadoTrasCargar = null;
      if (CODIGO_TRAS_CARGAR) {
        resultadoTrasCargar = await pagina.evaluate((codigo) => {
          try { return { ok: true, valor: JSON.parse(JSON.stringify((0, eval)(codigo) ?? null)) }; }
          catch (error) { return { ok: false, error: String((error && error.message) || error) }; }
        }, CODIGO_TRAS_CARGAR);
        // Un --tras-cargar que falla deja la rama SIN el cambio: el render saldría ✓ comparando lo mismo con lo mismo.
        if (!resultadoTrasCargar.ok) { console.log(`\n  ✗ --tras-cargar falló: ${resultadoTrasCargar.error}`); fallos++; }
      }

      let resultadoCambios = null;
      if (Object.keys(CAMBIOS).length) {
        resultadoCambios = await pagina.evaluate(async (cambios) => {
          const bancosReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
          const bancos = [...new Set(Object.values(cambios))].filter((sonido) => bancosReales[sonido]);
          // Precargar aquí NO sirve (medido: 23 de 23 notas al sinte de reserva): el export hace su
          // propia precarga con cancelación por género y lo cargado antes se pierde. Se mete el banco
          // en SU lista —la que pide a bancosQueNecesitaElGenero— y lo carga él, con lo demás.
          const listaOriginal = window.bancosQueNecesitaElGenero;
          if (bancos.length && typeof listaOriginal === 'function') {
            window.bancosQueNecesitaElGenero = function (genero) {
              return [...new Set([...(listaOriginal.call(this, genero) || []), ...bancos])];
            };
          }
          const plegar = (nota, sonido) => {
            const fichas = window.FichasDeInstrumento;
            const tesitura = fichas && typeof fichas.tesituraDe === 'function' ? fichas.tesituraDe(sonido) : null;
            const perfil = (window.REAL_BANK_PLAYBACK_PROFILE || {})[sonido] || {};
            const grave = tesitura ? tesitura.grave : perfil.midiMin;
            const aguda = tesitura ? tesitura.aguda : perfil.midiMax;
            if (!Number.isFinite(grave) || !Number.isFinite(aguda) || aguda - grave < 12) return nota;
            let plegada = nota;
            while (plegada < grave) plegada += 12;
            while (plegada > aguda) plegada -= 12;
            return plegada;
          };
          const cuenta = {};
          const original = window.triggerInstrumentOneShotAt;
          window.triggerInstrumentOneShotAt = function (midi, tiempo, duracion, velocidad, opciones) {
            const opcionesDeLaNota = opciones || {};
            const pista = String(opcionesDeLaNota.trackId || opcionesDeLaNota.track || '').trim();
            const cambio = cambios[pista];
            if (!cambio || opcionesDeLaNota._capaApilada) return original.apply(this, arguments);
            const registro = cuenta[pista] || (cuenta[pista] = { sonido: cambio, notas: 0, pedidos: {}, rutas: {} });
            registro.notas += 1;
            const pedido = String(opcionesDeLaNota.instrumentId || opcionesDeLaNota.instrument || '?');
            registro.pedidos[pedido] = (registro.pedidos[pedido] || 0) + 1;
            // La traza del motor, solo alrededor de ESTA nota: dice la ruta que tomó de verdad.
            const trazaPrevia = window.__traceVoices;
            window.__traceVoices = true;
            window.__voiceTrace = [];
            try {
              return original.call(this, plegar(Number(midi), cambio), tiempo, duracion, velocidad,
                Object.assign({}, opcionesDeLaNota, { instrumentId: cambio, instrument: cambio }));
            } finally {
              for (const traza of window.__voiceTrace || []) {
                if (traza.ruta && traza.ruta !== 'ENTER') registro.rutas[traza.ruta] = (registro.rutas[traza.ruta] || 0) + 1;
              }
              window.__traceVoices = trazaPrevia;
            }
          };
          window.__cambiosDeInstrumento = cuenta;
          return { bancosPrecargados: bancos, enLaListaDelExport: typeof listaOriginal === 'function' };
        }, CAMBIOS);
      }

      const yaVistos = new Set(fs.readdirSync(descargas));
      const informe = await pagina.evaluate(async (generoPedido, segundos, pistaSola, conStems, codigoAntes, numeroDeCancion, deGolpe) => {
        if (typeof window.exportarCancionOffline !== 'function') return { error: 'exportarCancionOffline no expuesta' };
        if (typeof window.__resembrarOido === 'function') window.__resembrarOido();
        const antesDeComponer = () => {
          if (typeof window.__resembrarOido === 'function') window.__resembrarOido();
          // La canción N: fijar el contador y REROLLAR (el reroll es quien sortea la cara; sin
          // esta llamada el export se queda con la cara de la canción 0 — ver --cancion arriba).
          if (numeroDeCancion !== '' && typeof window.rerollAutoComposerSongVariation === 'function') {
            try {
              window.state.autoComposerSongCounter = Number(numeroDeCancion) || 0;
              window.rerollAutoComposerSongVariation(window.state.autoComposerGenre);
            } catch (error) { /* si el reroll falla, se compone la canción de siempre */ }
          }
          if (codigoAntes) {
            try { window.__resultadoAntesDeComponer = { ok: true, valor: JSON.parse(JSON.stringify((0, eval)(codigoAntes) ?? null)) }; }
            catch (error) { window.__resultadoAntesDeComponer = { ok: false, error: String((error && error.message) || error) }; }
          }
        };
        try {
          return await window.exportarCancionOffline({
            genero: generoPedido, segundos, stems: conStems, download: true, restaurarDirecto: false,
            antesDeComponer,
            ...(pistaSola ? { soloPista: pistaSola } : {}),
            ...(deGolpe ? { porTrozos: false } : {}),
          });
        } catch (error) { return { error: String((error && error.message) || error) }; }
      }, genero, SEGUNDOS_A_COMPONER, PISTA_SOLA, CON_STEMS, CODIGO_ANTES_DE_COMPONER, NUMERO_DE_CANCION, DE_GOLPE);

      const master = (informe && informe.archivos || [])[0] || {};
      const estadoTrasRender = await pagina.evaluate(() => ({
        generoEnEstado: window.state && window.state.autoComposerGenre,
        bpm: window.state && window.state.bpm,
        // Para saber DÓNDE cae un tramo (--desde): compases de la canción y fase en la que acabó el render.
        compasesCancion: window.state && Number(window.state.autoComposerSongBars) || null,
        resultadoAntesDeComponer: window.__resultadoAntesDeComponer || null,
        cambiosDeInstrumento: window.__cambiosDeInstrumento || null,
        faseAlAcabar: window.state && window.state.autoComposerMacroPhase || null,
        // LA TONALIDAD QUE SONÓ AL ACABAR (2026-10-08): la verdad con la que se mide el detector de tonalidad
        // de «tocar encima» (OidoDelTema). Al acabar, porque el tramo guardado es el final del render.
        tonicaAlAcabar: window.state && Number.isFinite(Number(window.state.autoComposerPhraseRoot))
          ? ((Math.round(Number(window.state.autoComposerPhraseRoot)) % 12) + 12) % 12 : null,
        escalaAlAcabar: window.state && window.state.autoComposerScale || null,
        // El transporte de tono (puente de banda, subida celta): lo que suena es tónica + esto (09-10).
        desplazamientoAlAcabar: window.state ? Number(window.state.autoComposerKeyShift) || 0 : null,
        // La cara que SONÓ (forzada o sorteada): sin ella dos WAV del "mismo género" no son comparables.
        cara: (window.state && window.state.autoComposerSongRecipe && window.state.autoComposerSongRecipe.name) || null,
        carasDelGenero: typeof window.recetasDelGenero === 'function'
          ? window.recetasDelGenero(window.state && window.state.autoComposerGenre) : null,
        // Prueba de que el knob llegó: sin esto un A/B puede comparar dos veces lo mismo.
        direccionSeria: window.DireccionSeria && typeof window.DireccionSeria.stats === 'function'
          ? window.DireccionSeria.stats() : null,
      }));
      if (informe && !informe.error) Object.assign(informe, estadoTrasRender);
      // La sonda puede devolver una promesa (p. ej. renders de prueba dentro de la página): se espera.
      const resultadoSonda = CODIGO_SONDA ? await pagina.evaluate(async (codigo) => {
        try { return { ok: true, valor: JSON.parse(JSON.stringify((await (0, eval)(codigo)) ?? null)) }; }
        catch (error) { return { ok: false, error: String((error && error.message) || error) }; }
      }, CODIGO_SONDA) : null;
      if (resultadoSonda && !resultadoSonda.ok) { console.log(`\n  ✗ --sonda falló: ${resultadoSonda.error}`); fallos++; }
      const notasQueSonaron = CON_NOTAS ? await pagina.evaluate(() => Object.values(window.__notasQueSonaron || {})) : null;
      if (!informe || informe.error || master.mudo) {
        console.log(`✗ ${informe && informe.error ? informe.error : 'mudo / sin respuesta'}`);
        // Un bounce mudo es un dato (la pista no sonó): la sonda se enseña igual para poder saber por qué.
        if (resultadoSonda && resultadoSonda.ok) console.log(`  sonda: ${JSON.stringify(resultadoSonda.valor).slice(0, 1500)}`);
        fallos++;
      } else {
        const wav = await esperarDescarga(descargas, yaVistos, CON_STEMS ? /-master\.wav$/i : /\.wav$/i);
        if (!wav) { console.log('✗ la descarga no llegó'); fallos++; } else {
          // El número de canción entra en el nombre: si no, cinco canciones seguidas del mismo
          // género y semilla se pisan entre sí en la misma carpeta (2026-09-14).
          const destinoWav = path.join(DESTINO, `${genero}${CARA ? '-' + CARA : ''}${PISTA_SOLA ? '-' + PISTA_SOLA : ''}${NUMERO_DE_CANCION !== '' ? '-c' + NUMERO_DE_CANCION : ''}-s${SEMILLA}.wav`);
          if (DESDE > 0) {
            // Recorte al tramo pedido. Si ffmpeg falla se guarda el WAV entero y el json lo dice.
            const recorte = require('child_process').spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(DESDE),
              '-t', String(SEGUNDOS), '-i', wav, '-c:a', 'pcm_s16le', destinoWav]);
            if (recorte.status !== 0) { fs.copyFileSync(wav, destinoWav); informe.recorteFallido = String(recorte.stderr || '').slice(0, 200); }
          } else {
            fs.copyFileSync(wav, destinoWav);
          }
          // El género que el export DICE haber compuesto: si no es el pedido, el WAV no vale
          // (pasó con ambient el 2026-09-10: salió a 123 BPM y CLAP lo oyó como drum & bass).
          const generoCompuesto = informe.genero || '?';
          fs.writeFileSync(destinoWav.replace(/\.wav$/, '.json'), JSON.stringify({
            generoPedido: genero, generoCompuesto, generoEnEstado: informe.generoEnEstado, bpm: informe.bpm,
            caraPedida: CARA || null, cara: informe.cara, carasDelGenero: informe.carasDelGenero,
            desde: DESDE, segundosCompuestos: SEGUNDOS_A_COMPONER, recorteFallido: informe.recorteFallido || null,
            compasesCancion: informe.compasesCancion, faseAlAcabar: informe.faseAlAcabar,
            tonicaAlAcabar: informe.tonicaAlAcabar, escalaAlAcabar: informe.escalaAlAcabar, desplazamientoAlAcabar: informe.desplazamientoAlAcabar,
            // Con --stems: rms/pico de cada bus ANTES del máster (drums, music) — la vara de niveles.
            buses: CON_STEMS ? informe.archivos : null,
            sonda: CODIGO_SONDA ? { codigo: CODIGO_SONDA, resultado: resultadoSonda } : null,
            notas: notasQueSonaron,
            antesDeComponer: CODIGO_ANTES_DE_COMPONER ? { codigo: CODIGO_ANTES_DE_COMPONER, resultado: informe.resultadoAntesDeComponer || null } : null, direccionSeria: informe.direccionSeria, pistaSola: PISTA_SOLA || null, trasCargar: CODIGO_TRAS_CARGAR ? { codigo: CODIGO_TRAS_CARGAR, resultado: resultadoTrasCargar } : null, semilla: SEMILLA, segundos: SEGUNDOS, overrides: OVERRIDES,
            cambios: Object.keys(CAMBIOS).length ? { pedidos: CAMBIOS, precarga: resultadoCambios, porPista: informe.cambiosDeInstrumento } : null,
            rms: master.rms, pico: master.pico,
            // Coste del render, separado en sus dos mitades: sirve para saber si el export
            // va lento por el motor (componer) o por el grafo de audio (renderizar).
            msComponer: informe.msComponer, msRender: informe.msRender,
            pasosCompuestos: informe.pasosCompuestos, velocidadVsTiempoReal: informe.velocidadVsTiempoReal,
          }, null, 2));
          let aviso = generoCompuesto === genero ? '' : `  ⚠ compuso "${generoCompuesto}"`;
          if (CARA && String(informe.cara || '').toLowerCase() !== CARA.toLowerCase()) {
            aviso += `  ⚠ cara pedida "${CARA}" pero sonó "${informe.cara}" (caras: ${(informe.carasDelGenero || []).join(', ')})`;
          }
          for (const [pista, registro] of Object.entries(informe.cambiosDeInstrumento || {})) {
            const rutas = Object.entries(registro.rutas).map(([ruta, notas]) => `${ruta} ${notas}`).join(', ');
            if (registro.rutas['FALLBACK-SYNTH'] || (registro.rutas.SYNTH && (resultadoCambios.bancosPrecargados || []).includes(registro.sonido))) {
              aviso += `  ⚠ ${pista}→${registro.sonido} cayó al sinte (${rutas})`;
            }
          }
          for (const pista of Object.keys(CAMBIOS)) {
            if (!(informe.cambiosDeInstrumento || {})[pista]) aviso += `  ⚠ la pista "${pista}" no tocó ninguna nota: el cambio no se oye`;
          }
          console.log(`✓ cara ${informe.cara || '?'} · rms ${Number(master.rms).toFixed(4)} · pico ${Number(master.pico).toFixed(3)} → ${path.relative(RAIZ, destinoWav)}${aviso}`);
        }
      }
      // --guardar-stems (2026-09-23, paridad del motor de Node): con --stems los WAV de cada bus se
      // descargaban y se borraban con la carpeta temporal; solo sobrevivía el máster. Ahora se copian
      // junto al máster como <nombre>-<bus>.wav para poder comparar bus a bus.
      if (CON_STEMS && process.argv.includes('--guardar-stems')) {
        for (const archivo of fs.readdirSync(descargas).filter((nombre) => /\.wav$/i.test(nombre))) {
          const bus = (archivo.match(/-(drums|music|master)\.wav$/i) || [])[1];
          if (bus && bus.toLowerCase() !== 'master') fs.copyFileSync(path.join(descargas, archivo), path.join(DESTINO, `${genero}${CARA ? '-' + CARA : ''}-s${SEMILLA}-${bus.toLowerCase()}.wav`));
        }
      }
      await pagina.close();
      try { fs.rmSync(descargas, { recursive: true, force: true }); } catch (_e) { /* temporal */ }
    }
    await navegador.close();
  } catch (error) {
    if (navegador) { try { await navegador.close(); } catch (_e) { /* ya cerrado */ } }
    servidor.close();
    console.error('\n  ✗ error del arnés:', error.message);
    process.exit(1);
  }
  servidor.close();
  process.exit(fallos ? 2 : 0);
})();

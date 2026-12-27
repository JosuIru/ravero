#!/usr/bin/env node
/**
 * SALUD DE LA RADIO — ¿compone bien y le sobra máquina, por género?
 * ============================================================================
 * Responde de una pasada las tres preguntas que se hacen del modo radio:
 *
 *   ¿COMPONE?    pistas que suenan, y si el timbre es real o fallback sintético.
 *   ¿LE SOBRA?   velocidad de render (× tiempo real), nivel de la escalera de
 *                calidad y sample rate al que acabó. Velocidad ≈1× significa que
 *                el teléfono va al límite; la escalera ya habrá degradado antes.
 *   ¿SE ROMPE?   cortes de audio y colchón restante.
 *
 * Se mide en modo MÓVIL por defecto (--escritorio para lo contrario), porque el
 * teléfono es donde aprieta: es el que "se quema".
 *
 * Cómo leer el % sintético: `organ` y `sub` son sintéticos POR DISEÑO en varios
 * géneros, así que un 10-20% es sano. Lo que delata un fallo de carga es ver
 * guitarras, pianos o cuerdas ahí.
 *
 * Uso:
 *   node scripts/eval/radio-salud.js --chunks=8
 *   node scripts/eval/radio-salud.js --genres=techno,rock,celtic --chunks=8
 *   node scripts/eval/radio-salud.js --escritorio
 *
 * MIDE CON --chunks ALTO (8+). Con 3 trozos el arreglo aún se está poblando: rock daba
 * "2 voces melódicas, 5,02× de margen" y con 8 da 5 voces y 1,45×. La foto corta miente
 * en las DOS direcciones — hace parecer pobre un arreglo sano y holgado un motor apretado.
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
// Mezcla deliberada: dos electrónicos (los más caros de sintetizar), dos de banda
// (los que más pistas mueven) y dos acústicos (los que más muestras cargan).
const GENEROS = String(argVal('genres', 'techno,dubstep,rock,reggae,celtic,arabic'))
  .split(',').map((g) => g.trim().toLowerCase()).filter(Boolean);
const CHUNKS = Math.max(1, Number(argVal('chunks', '3')) || 3);
// --desde=X: arranca en X y ROTA al género medido, que es lo que hace la radio de verdad.
// Un género medido en frío puede estar sano y sonar sucio en rotación (arrastre de
// pistas del anterior), así que sin esto la medición no representa lo que se oye.
const DESDE = String(argVal('desde', '')).trim().toLowerCase();
const SEMILLA = (() => {
  const arg = process.argv.find((a) => a.startsWith('--semilla='));
  return arg ? Number(arg.split('=')[1]) : NaN;
})();
const COMO_MOVIL = !process.argv.includes('--escritorio');
// --knob=NOMBRE=valor (repetible): fija globales ANTES de que cargue la app. Es la única
// forma de tener GRUPO DE CONTROL: sin él, un cambio se compara contra el recuerdo de otra
// corrida, y la carga de la máquina basta para invertir el veredicto.
const KNOBS = process.argv.filter((a) => a.startsWith('--knob=')).map((a) => {
  const [nombre, ...resto] = a.slice('--knob='.length).split('=');
  const bruto = resto.join('=');
  let valor = bruto;
  if (bruto === 'true') valor = true;
  else if (bruto === 'false') valor = false;
  else if (bruto !== '' && Number.isFinite(Number(bruto))) valor = Number(bruto);
  return { nombre, valor };
});
const ESPERA_MAX_MS = Math.max(60000, Number(argVal('timeout', '240000')) || 240000);

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.wav': 'audio/wav', '.flac': 'audio/flac', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
function arrancarServidor() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const archivo = path.join(repo, rel);
      if (!archivo.startsWith(repo) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(archivo)] || 'application/octet-stream' });
      fs.createReadStream(archivo).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  let navegador;
  const filas = [];
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'new',
      protocolTimeout: 0,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    // SEMILLA (2026-08-26). Sin ella cada pasada estrena canción, y entonces la velocidad
    // de render y el número de pistas cambian por el SORTEO, no por lo que estés probando:
    // un A/B así no puede atribuir nada. Con semilla, las dos ramas componen la MISMA
    // música y la diferencia es la rama. Uso: --semilla=7 (omitir = aleatorio, como antes).
    if (Number.isFinite(SEMILLA)) {
      await pagina.evaluateOnNewDocument((valor) => {
        let estado = valor;
        Math.random = function random() {
          estado = (estado + 0x6D2B79F5) >>> 0;
          let t = estado;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }, SEMILLA);
      console.log(`  (semilla ${SEMILLA} — las dos ramas componen la misma música)`);
    }
    if (COMO_MOVIL) await pagina.evaluateOnNewDocument(() => { window.__NGM_REAL_MOBILE = true; });
    if (KNOBS.length) {
      await pagina.evaluateOnNewDocument((lista) => {
        lista.forEach(({ nombre, valor }) => { window[nombre] = valor; });
      }, KNOBS);
      console.log('  (knobs: ' + KNOBS.map((k) => `${k.nombre}=${k.valor}`).join(', ') + ')');
    }
    console.log(COMO_MOVIL ? '  (modo MÓVIL real)' : '  (modo escritorio)');
    pagina.on('pageerror', (e) => console.error('  [pageerror]', e.message));
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 4000));

    for (const genero of GENEROS) {
      const r = await pagina.evaluate(async (g, nChunks, esperaMax, desde) => {
        const esperar = (ms) => new Promise((rr) => setTimeout(rr, ms));
        if (typeof window.__iniciarRadio !== 'function') return { error: 'sin __iniciarRadio' };
        if (window.__radioEstadoDebug && window.__radioEstadoDebug.activo && typeof window.__pararRadio === 'function') {
          try { window.__pararRadio(); } catch (_e) { /* noop */ }
          await esperar(1200);
        }
        const inicio = await window.__iniciarRadio(desde || g, {});
        if (inicio && inicio.error) return { error: inicio.error };
        const estado = window.__radioEstadoDebug || {};
        // Separar el género medido del anterior VACIANDO el anillo, no filtrando por
        // tiempo. En radio el render es OFFLINE y cada trozo estrena contexto, así que el
        // `t` con que se sella cada disparo reempieza en cero y no es comparable con el
        // reloj en vivo: filtrar por instante daba cero disparos, y una ventana ancha daba
        // los del género anterior atribuidos al medido.
        const vaciarAnillo = () => { if (Array.isArray(window.__sampleTriggerLog)) window.__sampleTriggerLog.length = 0; };
        if (desde && desde !== g) {
          // Dejar asentar un trozo del género de partida y rotar, como la playlist.
          let esperaPrevia = 0;
          while (esperaPrevia < 90000 && (Number(estado.chunksRenderizados) || 0) < 1) { await esperar(1000); esperaPrevia += 1000; }
          if (typeof window.__radioCambiarGeneroAhora === 'function') await window.__radioCambiarGeneroAhora(g);
        }
        vaciarAnillo();
        // traceRadioSalida sólo registra si __radioTrace existe: sin esto no hay forma de
        // ver POR QUÉ una voz no sonó (turno del gobernador, clip muteado, paso sin nota).
        window.__radioTrace = { should: {}, trigger: {}, actual: {}, velSum: {}, skip: {}, salida: {} };
        const marca = Number(estado.chunksRenderizados) || 0;
        let esperado = 0;
        // CENSO ACUMULADO, no foto final: el anillo se poda a 200-400 entradas, así que
        // leerlo sólo al terminar pierde las voces que entran a ratos (una guitarra que
        // sólo toca en el estribillo desaparece del recuento). Se vacía y se acumula cada
        // par de segundos, de modo que el resultado no depende del tamaño del anillo.
        const acumulado = [];
        const recogerAnillo = () => {
          const a = window.__sampleTriggerLog;
          if (!Array.isArray(a) || !a.length) return;
          for (const hit of a) if (hit) acumulado.push({ track: hit.track, banco: hit.bank });
          a.length = 0;
        };
        while (esperado < esperaMax) {
          if (((Number(estado.chunksRenderizados) || 0) - marca) >= nChunks) break;
          await esperar(1000);
          esperado += 1000;
          if (esperado % 2000 === 0) recogerAnillo();
        }
        recogerAnillo();
        // LECTURA DIRECTA DEL ANILLO (vaciado tras la rotación), no quienSono().
        //
        // Es una MUESTRA, no un censo: el anillo se poda a 200-400 entradas, así que los
        // porcentajes describen el final del render. Sirve para "¿el timbre es real?" y
        // "¿qué voces suenan?", no para contar golpes.
        const recientes = acumulado;
        const porPista = {};
        const porBancoSynth = {};
        let disparosConBanco = 0;
        let disparosSynth = 0;
        recientes.forEach((v) => {
          porPista[v.track || '?'] = (porPista[v.track || '?'] || 0) + 1;
          const banco = String(v.banco || v.bank || '');
          if (!banco) return;
          disparosConBanco += 1;
          if (banco.indexOf('(synth)') === 0) {
            disparosSynth += 1;
            const limpio = banco.replace('(synth) ', '');
            porBancoSynth[limpio] = (porBancoSynth[limpio] || 0) + 1;
          }
        });
        const ctx = estado.playbackCtx;
        const colchonSeg = ctx ? Math.max(0, (Number(estado.siguienteInicio) || 0) - ctx.currentTime) : 0;
        // PISTAS HUÉRFANAS: las que suenan pero el género destino NO declara en su mapa.
        // Es la firma del arrastre entre géneros — una pista del anterior que sigue viva.
        const mapaDelGenero = (window.GENRE_TRACK_INSTRUMENTS || {})[String((window.state || {}).autoComposerGenre || '').toLowerCase()] || null;
        const huerfanas = [];
        if (mapaDelGenero) {
          const declaradas = new Set(Object.keys(mapaDelGenero));
          // Los instrumentos declarados también valen como nombre de pista: varios
          // géneros nombran la pista por su timbre (reese, sub, 808…).
          Object.values(mapaDelGenero).forEach((v) => { if (typeof v === 'string' && v) declaradas.add(v); });
          // ROLES GENÉRICOS del arreglo: existen en cualquier género aunque su mapa no los
          // nombre uno a uno, así que no son "de otro género". Sin esta lista completa la
          // sonda acusaba de arrastre a `keys` en rock y a `synth_stab` en techno, que son
          // parte legítima de su instrumentación.
          ['kick', 'snare', 'hihat', 'clap', 'tom', 'cymbal', 'crash', 'ride', 'perc',
           'bass', 'instrument', 'lead', 'pad', 'keys', 'strings', 'arp', 'chords',
           'synth_stab', 'synth_pad', 'brass', 'guitar_lead', 'guitar_rhythm',
          ].forEach((t) => declaradas.add(t));
          Object.keys(porPista).forEach((t) => { if (!declaradas.has(t)) huerfanas.push(`${t}×${porPista[t]}`); });
        }
        // Salidas del trace: distingue "calla porque le toca el turno" de un fallo.
        const salidas = (window.__radioTrace && window.__radioTrace.salida) || {};
        return {
          salidas,
          huerfanas,
          generoReal: String((window.state || {}).autoComposerGenre || '?'),
          chunks: (Number(estado.chunksRenderizados) || 0) - marca,
          velocidad: Number(estado.ultimaVelocidad) || 0,
          nivel: Number(estado.nivelCalidad) || 0,
          sampleRate: Number(estado.sampleRate) || 0,
          cortes: Number(estado.cortes) || 0,
          colchonSeg: Number(colchonSeg.toFixed(1)),
          pistas: porPista,
          // TRIGGER vs ACTUAL de la percusión (2026-08-26): es el par que delata un golpe
          // que el secuenciador pide y NO suena — la firma de una velocidad a cero o de un
          // descarte mudo. `pistas` solo cuenta lo que sonó, así que sin esto una pérdida
          // del 30 % de los kicks es invisible.
          percusion: (() => {
            const t = window.__radioTrace || {};
            const filas = {};
            for (const pista of ['kick', 'snare', 'hihat', 'clap', 'bass']) {
              const pedidos = Number((t.trigger || {})[pista] || 0);
              const sonaron = Number((t.actual || {})[pista] || 0);
              if (!pedidos && !sonaron) continue;
              filas[pista] = { pedidos, sonaron,
                perdidos: Math.max(0, pedidos - sonaron),
                pct: pedidos ? Math.round((100 * sonaron) / pedidos) : null };
            }
            return filas;
          })(),
          disparosConBanco,
          disparosSynth,
          synthPorBanco: porBancoSynth,
          // FRESCURA (2026-08-26): `regens` lo incrementa SOLO el carril de bajo
          // (run-bar-maintenance ~460, tope 3/tick). Sin este dato no se distingue
          // "la radio va justa de máquina" de "la radio gasta la máquina regenerando
          // clips que aún no va a oír nadie" — que piden arreglos opuestos.
          frescura: (() => {
            const fr = window.__autoDjFrescura || null;
            if (!fr || !fr.ticks) return null;
            return { regens: fr.regens || 0, fills: fr.fills || 0, ticks: fr.ticks,
              regensPorTick: Number(((fr.regens || 0) / fr.ticks).toFixed(2)),
              fillsPorTick: Number(((fr.fills || 0) / fr.ticks).toFixed(2)) };
          })(),
        };
      }, genero, CHUNKS, ESPERA_MAX_MS, DESDE);

      if (r.error) { console.log(`\n=== ${genero} ===\n  ✗ ${r.error}`); continue; }
      filas.push({ genero, ...r });

      const pistas = Object.entries(r.pistas).sort((a, b) => b[1] - a[1]);
      const pctSynth = r.disparosConBanco ? Math.round((r.disparosSynth / r.disparosConBanco) * 100) : 0;
      const cuales = Object.entries(r.synthPorBanco).sort((a, b) => b[1] - a[1]).slice(0, 4)
        .map(([k, n]) => `${k}×${n}`).join(', ');
      console.log(`\n=== ${genero}${r.generoReal !== genero ? ` (⚠ el motor está en "${r.generoReal}")` : ''} ===`);
      console.log(`  render ${r.velocidad.toFixed(2)}× tiempo real · nivel ${r.nivel} · ${r.sampleRate} Hz · `
        + `cortes ${r.cortes} · colchón ${r.colchonSeg}s`);
      console.log(`  pistas(${pistas.length}): ${pistas.map(([k, n]) => `${k}×${n}`).join(', ') || '—'}`);
      console.log(`  timbre: ${100 - pctSynth}% real` + (pctSynth ? `  ·  synth ${pctSynth}%: ${cuales}` : ''));
      if (r.percusion && Object.keys(r.percusion).length) {
        const linea = Object.entries(r.percusion)
          .map(([k, v]) => `${k} ${v.sonaron}/${v.pedidos}${v.pct !== null && v.pct < 90 ? ` (${v.pct}% ⚠)` : ''}`)
          .join(' · ');
        console.log(`  percusión sonaron/pedidos: ${linea}`);
      }
      if (r.frescura) {
        console.log(`  frescura: regen ${r.frescura.regens}/rellenos ${r.frescura.fills} en ${r.frescura.ticks} ticks`
          + ` · ${r.frescura.regensPorTick} regen/tick (tope 3)`
          + (r.frescura.regensPorTick >= 2.4 ? '  ⚠ carril de bajo SATURADO' : ''));
      }
      const turnos = Object.entries(r.salidas || {}).filter(([k]) => /densidad-turno/.test(k));
      if (turnos.length) console.log(`  gobernador: ${turnos.map(([k, n]) => k + '×' + n).join(', ')}`);
      // Separado del gobernador a propósito (2026-08-26): un fader a cero lo pone la
      // orquestación de sección o el arco, no el reparto de voces. Antes iban en el mismo
      // saco y el panel acusaba al gobernador de pistas que ni había llegado a valorar.
      const faderCero = Object.entries(r.salidas || {}).filter(([k]) => /fader-cero/.test(k));
      if (faderCero.length) console.log(`  fader a cero (sección/arco, no el gobernador): ${faderCero.map(([k, n]) => k + '×' + n).join(', ')}`);
      if (r.huerfanas && r.huerfanas.length) console.log(`  ⚠ pistas HUÉRFANAS (no las declara el género): ${r.huerfanas.join(', ')}`);
    }

    // --- veredicto ------------------------------------------------------------------
    console.log('\n──────────────────────────────────────────────────────────────');
    const avisos = [];
    for (const f of filas) {
      const pctSynth = f.disparosConBanco ? Math.round((f.disparosSynth / f.disparosConBanco) * 100) : 0;
      // Un render por debajo de ~1,3× no tiene margen: cualquier pico del teléfono
      // (una notificación, otra pestaña) se convierte en corte audible.
      if (f.velocidad && f.velocidad < 1.3) avisos.push(`${f.genero}: render ${f.velocidad.toFixed(2)}× — sin margen, cualquier pico corta`);
      if (f.cortes > 0) avisos.push(`${f.genero}: ${f.cortes} corte(s) de audio`);
      if (f.nivel >= 2) avisos.push(`${f.genero}: escalera degradada a nivel ${f.nivel} (${f.sampleRate} Hz)`);
      // OJO: quienSono sólo registra one-shots de INSTRUMENTOS; la batería no pasa por
      // ahí. Esta cuenta es de voces MELÓDICAS, no de pistas totales.
      if (Object.keys(f.pistas).length <= 2) avisos.push(`${f.genero}: solo ${Object.keys(f.pistas).length} voz/voces melódicas`);
      if (f.huerfanas && f.huerfanas.length) avisos.push(`${f.genero}: arrastra pistas de otro género — ${f.huerfanas.join(', ')}`);
      // Bancos que NUNCA deberían salir por síntesis: si aparecen, el banco no llegó.
      const sospechosos = Object.keys(f.synthPorBanco).filter((b) => /guitar|piano|violin|cello|sax|trumpet|flute|harp|accordion/.test(b));
      if (sospechosos.length) avisos.push(`${f.genero}: cae a síntesis en ${sospechosos.join(', ')} — el banco real no llegó`);
      if (pctSynth > 45) avisos.push(`${f.genero}: ${pctSynth}% de disparos sintéticos`);
    }
    if (!avisos.length) console.log('✓ Sin avisos: todos los géneros con margen de render y timbre real.');
    else { console.log(`${avisos.length} aviso(s):`); avisos.forEach((a) => console.log('  ⚠ ' + a)); }
  } catch (e) {
    console.error('✗', e.message);
    process.exitCode = 1;
  } finally {
    if (navegador) await navegador.close();
    servidor.close();
  }
})();

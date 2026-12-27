#!/usr/bin/env node
/**
 * PC FLOJO Y MEMORIA — qué pasa cuando la máquina no da abasto (2026-09-15)
 * ============================================================================
 * POR QUÉ. El usuario, dos veces: "enseguida se ralentiza si hay más procesos en segundo
 * plano, y en ordenadores menos potentes noto composiciones más pobres". Eso NO es una
 * impresión: el motor tiene dos mecanismos que lo provocan a propósito
 *   · `isLowEndDevice` (≤4 núcleos o ≤4 GB) → perfil 'eco' de arranque, que no se recupera.
 *   · `evaluatePerformanceGuard` → con lag EMA del planificador > 18 (escritorio) hay
 *     "presión alta", y pasado 38 entra el freeze: primero `AlivioDeCarga` (suelta DSP y NO
 *     toca la música) y, si sigue atascado, intensidad ≤ 0,32 + arreglo mínimo. Eso último
 *     ES "suena pobre en composición".
 * Hasta hoy eso solo se podía confirmar teniendo delante el PC flojo. Esta vara lo REPRODUCE
 * en esta máquina con el estrangulador de CPU de Chrome (CDP `Emulation.setCPUThrottlingRate`)
 * y mide, a la vez, la RAM: heap de JS y buffers de samples decodificados.
 *
 * Lo que imprime, por cada factor de estrangulamiento: lag EMA del planificador, si saltó el
 * alivio o el freeze, la intensidad resultante, voces por compás y el heap.
 *
 * VARA DE LA FASE 0 DEL PLAN DE FLUIDEZ (2026-11-03, docs/PLAN-FLUIDEZ-2026-11-03.md). Se le añade:
 *   · RIQUEZA DE LO QUE SUENA: notas por compás y pistas distintas por compás (traza de voces), y su
 *     proporción frente al PRIMER ×1. El objetivo del plan es que no baje al estrangular.
 *   · NOTAS TARDE: SchedulerSalud (peor retraso del planificador, resincronizaciones, críticos).
 *   · CONTROL NEGATIVO: repetir el 1 (`--factores=1,1,4,6`). El directo no es determinista; la
 *     diferencia entre los dos ×1 es el ruido, y nada por debajo de ella significa nada.
 *   · PROCESOS DE FONDO (V2): `--fondo=N` arranca N procesos que queman un núcleo cada uno (a
 *     prioridad normal) durante la parte medida de cada escenario. Es la queja «con varios procesos
 *     se atasca» de verdad, no emulada: úsese de noche y con el portátil frío.
 *   · El VIGÍA DE FLUIDEZ: segundos con cortes del hilo de audio y peldaño alcanzado.
 *
 *   · SEMILLA FIJA (11-03, tras la primera medida): sin ella cada escenario era otra canción (intensidad 0,58
 *     frente a 0,95 entre los dos ×1, notas/compás +30 %) y el ruido tapaba cualquier efecto. Math.random se
 *     siembra igual en cada página (`--semilla=N`); el directo sigue sin ser determinista (el orden de las
 *     llamadas depende de los temporizadores), pero la canción de partida es la misma.
 *   · EQUIPO DE GAMA BAJA (`--nucleos=4`, `--memoria=4`): el navegador declara esos núcleos y esa RAM, como
 *     un PC modesto. Con ≤4 de cualquiera, isLowEndDevice() deja el perfil 'eco' y el sonido CONGELADO para
 *     toda la sesión (playback-start.js) aunque el PC vaya sobrado: eso no lo reproduce el estrangulador.
 *
 *   · `--sin-colchon`: apaga el colchón adaptativo (src/ui/colchon-adaptativo.js) para medir lo que aporta.
 *
 * Uso: node scripts/eval/pc-flojo-y-memoria.js --genero=house --factores=1,1,4,6 --minutos=2 [--fondo=2] [--nucleos=4] [--semilla=7] [--sin-colchon]
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || process.env.CHROME_BIN || '/usr/bin/google-chrome';
const valorDe = (clave, pordefecto) => {
  const hit = process.argv.find((a) => a.startsWith(`--${clave}=`));
  return hit ? hit.split('=').slice(1).join('=') : pordefecto;
};
const GENERO = valorDe('genero', 'house');
const FACTORES = valorDe('factores', '1,4,6').split(',').map(Number).filter((n) => n >= 1);
const MINUTOS = Math.max(1, Math.min(6, Number(valorDe('minutos', 2))));
const NUCLEOS_DECLARADOS = Number(valorDe('nucleos', 0)) || 0;
const MEMORIA_DECLARADA_GB = Number(valorDe('memoria', 0)) || 0;
const SEMILLA = Number(valorDe('semilla', 7)) || 7;
// Control del colchón adaptativo (plan de fluidez 1.2): `--sin-colchon` lo apaga en la página, solo en esta vara.
const SIN_COLCHON = process.argv.includes('--sin-colchon');
const PROCESOS_DE_FONDO = Math.max(0, Math.min(8, Number(valorDe('fondo', 0)) || 0));
const { spawn } = require('child_process');
const quemadores = [];
function arrancarProcesosDeFondo() {
  for (let indice = 0; indice < PROCESOS_DE_FONDO; indice += 1) {
    quemadores.push(spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' }));
  }
}
function pararProcesosDeFondo() {
  while (quemadores.length) { try { quemadores.pop().kill('SIGKILL'); } catch (_e) { /* ya muerto */ } }
}
process.on('exit', pararProcesosDeFondo);
for (const senal of ['SIGINT', 'SIGTERM']) process.on(senal, () => { pararProcesosDeFondo(); process.exit(130); });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
function arrancarServidor() {
  return new Promise((resolve) => {
    const servidor = http.createServer((peticion, respuesta) => {
      const relativa = decodeURIComponent(peticion.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const absoluta = path.join(RAIZ, relativa);
      if (!absoluta.startsWith(RAIZ) || !fs.existsSync(absoluta) || fs.statSync(absoluta).isDirectory()) { respuesta.writeHead(404); respuesta.end(); return; }
      respuesta.writeHead(200, { 'Content-Type': MIME[path.extname(absoluta)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(absoluta).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolve(servidor));
  });
}

const leerEstado = () => ({
  // OJO: `performanceMonitorSchedulerLagEma` es una `let` de app.js, NO una propiedad de
  // window — leerla como `window.…` da 0 siempre (la primera versión de esta vara midió tres
  // escenarios con lag 0,0 y parecía que no pasaba nada). Va por el ámbito global del script.
  lag: (typeof performanceMonitorSchedulerLagEma !== 'undefined' ? Number(performanceMonitorSchedulerLagEma) : 0) || 0,
  // performanceProfile también es una `let` del ámbito global, no de window.
  perfil: String((typeof performanceProfile !== 'undefined' ? performanceProfile : null) || window.state?.performanceProfile || '?'),
  gamaBaja: Boolean(window.IS_LOW_END_DEVICE),
  intensidad: Number(window.state?.autoComposerIntensity) || 0,
  freeze: Boolean(window.state?.autoComposerUltraStableMode),
  bloqueoEstable: Boolean(window.state?.autoComposerStableSoundLock),
  alivio: (() => { try { return window.AlivioDeCarga?.estado?.() || null; } catch (_e) { return null; } })(),
  estres: Boolean(window.audioStressProtectionActive),
  heapMB: (performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0),
  salud: Object.assign({}, window.SchedulerSalud || {}),
  vigia: (() => { try { return window.VigiaDeFluidez?.estado?.() || null; } catch (_e) { return null; } })(),
  notasPorPista: Object.assign({}, (window.__vozContada || {}).porPista || {}),
  compasesConPistas: ((window.__vozContada || {}).pistasPorCompas || []).slice(),
  heapLimiteMB: (performance.memory ? performance.memory.jsHeapSizeLimit / 1048576 : 0),
  estadoBarra: String(document.getElementById('autoComposerStatus')?.textContent || '').slice(0, 60),
  // Compases SONADOS: el contador de pasos del transporte solo avanza (autoComposerBarCounter vuelve a 0 en
  // cada ciclo y daba compases/min falsos, 2026-11-03).
  compas: Math.floor((Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16)),
});

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  const filas = [];
  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new', protocolTimeout: 0,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream', '--js-flags=--expose-gc'],
    });
    for (const factor of FACTORES) {
      // Un contexto NUEVO por escenario: con la misma página de perfil, el 2º escenario heredaba del 1º lo que la
      // sesión guarda en localStorage (intensidad 0,93 → 0,58 en los dos ×1, siempre igual: no era ruido).
      const contexto = await navegador.createBrowserContext();
      const pagina = await contexto.newPage();
      const sesion = await pagina.target().createCDPSession();
      await pagina.evaluateOnNewDocument((semilla, nucleos, memoriaGb, sinColchon) => {
        let estadoDelGenerador = semilla >>> 0;
        Math.random = function aleatorioConSemilla() {
          estadoDelGenerador = (estadoDelGenerador + 0x6D2B79F5) >>> 0;
          let mezcla = estadoDelGenerador;
          mezcla = Math.imul(mezcla ^ (mezcla >>> 15), mezcla | 1);
          mezcla ^= mezcla + Math.imul(mezcla ^ (mezcla >>> 7), mezcla | 61);
          return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
        };
        if (nucleos > 0) Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => nucleos });
        if (memoriaGb > 0) Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => memoriaGb });
        if (sinColchon) {
          const apagarElColchon = () => { if (window.ColchonAdaptativo) window.ColchonAdaptativo.segundosDeMas = () => 0; else setTimeout(apagarElColchon, 50); };
          apagarElColchon();
        }
      }, SEMILLA, NUCLEOS_DECLARADOS, MEMORIA_DECLARADA_GB, SIN_COLCHON);
      await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
      await new Promise((r) => setTimeout(r, 3500));
      await pagina.evaluate((g) => {
        document.getElementById('playBtn')?.click();
        window.setAutoComposerEnabled?.(true);
        if (typeof window.setAutoComposerGenre === 'function') window.setAutoComposerGenre(g, { apply: true });
        window.state.autoComposerGenreManualLock = true;
        window.state.autoComposerLockedGenre = g;
      }, GENERO);
      // RIQUEZA: la traza de voces tiene tope de 240 entradas; se vacía cada 100 ms a un contador por pista y
      // a un registro de cuántas pistas distintas sonaron en cada compás.
      await pagina.evaluate(() => {
        window.__traceVoices = true;
        window.__vozContada = { porPista: {}, pistasPorCompas: [] };
        let compasEnCurso = -1;
        let pistasDelCompas = new Set();
        setInterval(() => {
          const traza = window.__voiceTrace || [];
          const compas = Math.floor((Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16));
          if (compas !== compasEnCurso) {
            if (compasEnCurso >= 0) window.__vozContada.pistasPorCompas.push(pistasDelCompas.size);
            compasEnCurso = compas; pistasDelCompas = new Set();
          }
          for (const voz of traza) {
            const pista = String((voz && voz.track) || '?');
            window.__vozContada.porPista[pista] = (window.__vozContada.porPista[pista] || 0) + 1;
            pistasDelCompas.add(pista);
          }
          traza.length = 0;
        }, 100);
      });
      await new Promise((r) => setTimeout(r, 12000));   // asentar ANTES de estrangular
      // RECOGER LA BASURA ANTES DE LEER EL HEAP (2026-11-07): sin esto, usedJSHeapSize cuenta también lo que aún no se
      // ha recogido, y con la CPU estrangulada el recolector va igual de lento → rock salía con +238 MB a ×4 y +433 a ×6
      // y no se sabía si era fuga o basura pendiente. Lo que queda tras recoger sí es memoria retenida.
      const recogerBasura = () => sesion.send('HeapProfiler.collectGarbage').catch(() => {});
      await recogerBasura();
      const antes = await pagina.evaluate(leerEstado);
      arrancarProcesosDeFondo();
      // Estrangular: `rate` 4 = la máquina va 4 veces más lenta. Es la forma honesta de
      // simular "otro proceso comiéndose la CPU" sin cargar de verdad esta máquina (que
      // falsearía la medida del resto).
      if (factor > 1) await sesion.send('Emulation.setCPUThrottlingRate', { rate: factor });
      const muestras = [];
      const pasos = Math.max(2, Math.round((MINUTOS * 60) / 10));
      for (let i = 0; i < pasos; i += 1) {
        await new Promise((r) => setTimeout(r, 10000));
        muestras.push(await pagina.evaluate(leerEstado));
      }
      pararProcesosDeFondo();
      await recogerBasura();
      const ultima = Object.assign({}, muestras[muestras.length - 1], { heapMB: (await pagina.evaluate(leerEstado)).heapMB });
      const compasesMedidos = Math.max(1, ultima.compas - antes.compas);
      const notasAntes = Object.values(antes.notasPorPista).reduce((suma, n) => suma + n, 0);
      const notasDespues = Object.values(ultima.notasPorPista).reduce((suma, n) => suma + n, 0);
      const pistasPorCompas = ultima.compasesConPistas.slice(antes.compasesConPistas.length);
      filas.push({
        notasPorCompas: (notasDespues - notasAntes) / compasesMedidos,
        pistasPorCompas: pistasPorCompas.length ? pistasPorCompas.reduce((suma, n) => suma + n, 0) / pistasPorCompas.length : 0,
        peorRetrasoMs: Number(ultima.salud.peorLagMs) || 0,
        resyncs: (Number(ultima.salud.resyncs) || 0) - (Number(antes.salud.resyncs) || 0),
        criticos: (Number(ultima.salud.criticos) || 0) - (Number(antes.salud.criticos) || 0),
        vigia: ultima.vigia,
        factor,
        antes,
        lagMax: Math.max(...muestras.map((m) => m.lag)),
        lagFinal: ultima.lag,
        freeze: muestras.some((m) => m.freeze),
        // `activo` es solo el knob ALIVIO_DE_CARGA; lo que dice si se soltó lastre es `aliviado`.
        alivioActivo: muestras.some((m) => m.alivio && m.alivio.aliviado),
        intensidadFinal: ultima.intensidad,
        heapMB: ultima.heapMB,
        heapCreceMB: ultima.heapMB - antes.heapMB,
        compasesPorMinuto: (ultima.compas - antes.compas) / MINUTOS,
        barra: ultima.estadoBarra,
        perfil: ultima.perfil,
        sonidoCongelado: muestras.some((m) => m.bloqueoEstable),
      });
      await contexto.close();
    }
  } finally {
    if (navegador) await navegador.close();
    servidor.close();
  }

  const equipo = [NUCLEOS_DECLARADOS && `${NUCLEOS_DECLARADOS} núcleos`, MEMORIA_DECLARADA_GB && `${MEMORIA_DECLARADA_GB} GB`].filter(Boolean).join(', ');
  console.log(`\nPC FLOJO Y MEMORIA — ${GENERO}, ${MINUTOS} min por escenario, semilla ${SEMILLA}${PROCESOS_DE_FONDO ? `, ${PROCESOS_DE_FONDO} procesos de fondo` : ''}${equipo ? `, equipo declarado: ${equipo}` : ''}${SIN_COLCHON ? ', SIN colchón adaptativo' : ''}\n`);
  const base = filas.find((fila) => fila.factor === 1);
  console.log('  RIQUEZA Y RETRASOS (el plan pide que la riqueza no baje al estrangular; el 2º ×1 es el ruido)');
  console.log('  CPU/×   notas/compás (×1=100%)   pistas/compás   peor retraso   resyncs  críticos   vigía (peldaño · s con cortes)');
  for (const fila of filas) {
    const proporcion = base && base.notasPorCompas > 0 ? `${Math.round((fila.notasPorCompas / base.notasPorCompas) * 100)}%` : '?';
    const vigia = fila.vigia ? `${fila.vigia.nivel} · ${fila.vigia.segundosConCortes}` : '—';
    console.log(`  ${String(fila.factor).padStart(4)}×   ${fila.notasPorCompas.toFixed(1).padStart(8)} (${proporcion.padStart(4)})   ${fila.pistasPorCompas.toFixed(1).padStart(13)}   ${String(fila.peorRetrasoMs).padStart(9)} ms   ${String(fila.resyncs).padStart(6)}  ${String(fila.criticos).padStart(8)}   ${vigia}`);
  }
  console.log('');
  console.log('  CPU/×   lag EMA (máx→fin)  freeze  alivio  intensidad  compases/min   heap MB (Δ)   barra');
  for (const fila of filas) {
    console.log(`  ${String(fila.factor).padStart(4)}×   ${fila.lagMax.toFixed(1).padStart(7)} → ${fila.lagFinal.toFixed(1).padStart(5)}   ${(fila.freeze ? 'SÍ' : 'no').padEnd(6)}  ${(fila.alivioActivo ? 'SÍ' : 'no').padEnd(6)}  ${fila.intensidadFinal.toFixed(2).padStart(9)}   ${fila.compasesPorMinuto.toFixed(1).padStart(11)}   ${fila.heapMB.toFixed(0).padStart(5)} (${fila.heapCreceMB >= 0 ? '+' : ''}${fila.heapCreceMB.toFixed(0)})   ${fila.barra}`);
  }
  console.log(`\n  Perfil al final: ${filas.map((fila) => `${fila.factor}×=${fila.perfil}${fila.sonidoCongelado ? ' (sonido congelado)' : ''}`).join(' · ')}`);
  const segundoUno = filas.filter((fila) => fila.factor === 1)[1];
  if (base && segundoUno && base.notasPorCompas > 0) {
    const ruido = Math.abs(segundoUno.notasPorCompas / base.notasPorCompas - 1);
    if (ruido > 0.1) console.log(`  OJO: los dos ×1 difieren un ${Math.round(ruido * 100)} %: nada por debajo de eso es un efecto.`);
  }
  console.log('\n  Umbrales del guardián (escritorio): presión alta con lag > 18; freeze con lag > 38');
  console.log('  o 2 resyncs. El freeze deja intensidad ≤ 0,32 y arreglo mínimo — eso es lo que se');
  console.log('  oye como "composición pobre". Un heap que crece y no baja entre escenarios es fuga.\n');
})();

#!/usr/bin/env node
/**
 * VARA: ¿EL ENLACE ARRANCA AL TEMPO Y EN EL TONO QUE PIDE? (2026-10-08, «suena como esto»)
 * ============================================================================
 * `index.html?g=…&cara=…&bpm=…&tono=…` debe dejar la PRIMERA canción a ese tempo y con esa tónica
 * (o su relativa, si la escala de la cara es del otro modo), sin tocar la cara ni la escala. Abre cada
 * enlace como un usuario —carga la página, play y AutoDJ— y lee el estado a los segundos de sonar.
 *
 * CONTROL NEGATIVO en la misma tanda: el mismo enlace sin bpm ni tono. Si el control ya cae por
 * casualidad en el tempo y la tónica pedidos, el caso no prueba nada y la vara lo dice.
 *
 * Abre Chrome y suena (mudo): es medida PESADA — con el candado y por debajo de 75 °C:
 *   flock /run/user/1000/mesa-medida.lock nice -n 19 taskset -c 0-1 node scripts/audit/check-enlace-tempo-tono.js
 */
'use strict';
const puppeteer = require('puppeteer-core');
const { levantarServidor, RUTA_DE_CHROME } = require('../lib/sonda-en-vivo');

const NOMBRES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const CASOS = [
  { genero: 'techno', cara: 'hipnotico', bpm: 123, tono: 'Dbm', tonica: 1, menor: true },
  { genero: 'house', cara: 'deep', bpm: 112, tono: 'E', tonica: 4, menor: false },
  { genero: 'flamenco', cara: null, bpm: 96, tono: 'Am', tonica: 9, menor: true },
];
// Más allá del compás 8: la autoridad de tempo de run-bar tardaba unos 7 compases en devolverlo a la
// franja de la cara (house deep: 112 pedido → 123 sonando con el objetivo aún en 112).
const SEGUNDOS_SONANDO = 24;
const esperar = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));

async function abrirYLeer(navegador, puerto, consulta) {
  const pagina = await navegador.newPage();
  try {
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html?${consulta}`, { waitUntil: 'networkidle2', timeout: 90000 });
    await esperar(4000);
    // Lo que hace el usuario: play y el botón del AutoDJ (setAutoComposerEnabled, su setter). El
    // género NO se toca aquí: lo pone el enlace. Solo con play el estudio suena sin componer (medido:
    // 120 BPM, Do, sin cara, en los controles y en los pedidos — la primera versión medía eso).
    await pagina.evaluate(() => {
      document.getElementById('playBtn')?.click();
      window.setAutoComposerEnabled?.(true);
    });
    await esperar(SEGUNDOS_SONANDO * 1000);
    return await pagina.evaluate(() => {
      const st = window.state || {};
      const intervalos = window.getAutoComposerScaleIntervals?.(null) || [];
      const clases = intervalos.map((intervalo) => ((Number(intervalo) % 12) + 12) % 12);
      return {
        genero: st.autoComposerGenre, cara: (st.autoComposerSongRecipe || {}).name || null,
        bpm: Math.round(Number(st.bpm) * 10) / 10, objetivo: Number(st.autoComposerTempoTargetBpm) || null,
        tonica: ((Math.round(Number(st.autoComposerPhraseRoot)) % 12) + 12) % 12,
        escala: st.autoComposerScale, escalaMenor: clases.includes(3) && !clases.includes(4),
        sonando: st.playing === true, compas: Math.floor((Number(st.playbackStepCounter) || 0) / (Number(window.STEPS) || 16)),
      };
    });
  } finally { await pagina.close(); }
}

(async () => {
  const servidor = await levantarServidor();
  const puerto = servidor.address().port;
  const navegador = await puppeteer.launch({ executablePath: RUTA_DE_CHROME, headless: 'new', protocolTimeout: 0,
    defaultViewport: { width: 1440, height: 900 },
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  let fallos = 0;
  try {
    for (const caso of CASOS) {
      const base = `g=${caso.genero}${caso.cara ? `&cara=${caso.cara}` : ''}`;
      const control = await abrirYLeer(navegador, puerto, base);
      const pedido = await abrirYLeer(navegador, puerto, `${base}&bpm=${caso.bpm}&tono=${caso.tono}`);
      // Lo esperado depende de la escala que de verdad sonó: con el modo cruzado, la relativa.
      let tonicaEsperada = caso.tonica;
      if (pedido.escalaMenor && !caso.menor) tonicaEsperada = (caso.tonica + 9) % 12;
      if (!pedido.escalaMenor && caso.menor) tonicaEsperada = (caso.tonica + 3) % 12;
      // El tempo que SUENA (state.bpm), no el objetivo: la primera versión aceptaba el objetivo y dio
      // por bueno un house a 123 con 112 pedido. Margen 3,5 %: el rubato de TempoQueRespira llega al
      // 3 % (flamenco, a propósito: respira entre falsetas) — sigue cazando el 112 → 123 (+10 %).
      const tempoBien = Math.abs(pedido.bpm - caso.bpm) <= Math.max(2, caso.bpm * 0.035);
      const tonoBien = pedido.tonica === tonicaEsperada;
      const caraBien = !caso.cara || pedido.cara === caso.cara;
      const controlYaCasaba = Math.abs(control.bpm - caso.bpm) <= 3 && control.tonica === tonicaEsperada;
      const bien = tempoBien && tonoBien && caraBien && pedido.sonando;
      if (!bien) fallos += 1;
      console.log(`\n  ${bien ? '✓' : '✗'} ${base}&bpm=${caso.bpm}&tono=${caso.tono}`);
      console.log(`      control: ${control.bpm} BPM · ${NOMBRES[control.tonica]} ${control.escala} · cara ${control.cara} · compás ${control.compas}`);
      console.log(`      pedido:  ${pedido.bpm} BPM (objetivo ${pedido.objetivo}) · ${NOMBRES[pedido.tonica]} ${pedido.escala} · cara ${pedido.cara} · compás ${pedido.compas}`);
      console.log(`      esperado: ${caso.bpm} BPM · ${NOMBRES[tonicaEsperada]}${tonicaEsperada !== caso.tonica ? ' (relativa: la cara es del otro modo)' : ''}`);
      if (controlYaCasaba) console.log('      ⚠ el control ya caía ahí por casualidad: este caso no prueba nada');
    }
  } finally {
    await navegador.close();
    servidor.close();
  }
  console.log(fallos ? `\n  ✗ ${fallos} enlace(s) no arrancan donde piden\n` : '\n  ✓ los enlaces arrancan al tempo y en el tono pedidos\n');
  process.exit(fallos ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(2); });

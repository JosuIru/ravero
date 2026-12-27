#!/usr/bin/env node
/**
 * RONDA DE FALLOS — cada género suena 40 s en Chrome sin cabeza y se recoge lo que el motor confiesa (2026-10-17)
 * ================================================================================================
 * Desde que los catch mudos avisan a RedDeFallos (PLAN-DIEZ F9.5), el motor cuenta lo que antes se tragaba: la
 * primera noche salieron cuatro bugs reales (el trim del ampli que lanzaba en cada nota, la primera canción sin
 * timbres por orden de carga…). Esto lo hace sistemático: por cada género, abre la app con ?g=, arranca, deja
 * sonar y apunta (a) los fallos de RedDeFallos, (b) los errores de consola y los pageerror, (c) las alarmas del
 * panel de registro (pistas que se salen de su ventana) y (d) la lectura del medidor. Lo que se repite en varios
 * géneros va primero: eso es un bug del motor, no del género.
 *
 *   node scripts/eval/ronda-de-fallos.js                         # todos los géneros, 40 s cada uno
 *   node scripts/eval/ronda-de-fallos.js --generos=soul,rock --segundos=30
 *   node scripts/eval/ronda-de-fallos.js --generos=pop,rock --knobs='{"LOUDNESS_OBJETIVO_DOCE":false}' --sufijo=sin
 *     (A/B de una autoridad: también apunta trim del lazo, drive y makeup del máster y recorte del limitador)
 * Salida: reportes/eval/ronda-de-fallos-<fecha>[-sufijo].json y .md. Necesita el dev-server en 8123.
 * DE NOCHE (un Chrome por género roba CPU al directo). Síntomas: «FALLO EN EL MOTOR», «a veces chirría una nota».
 */
'use strict';
const fs = require('fs'); const path = require('path');
const puppeteer = require('puppeteer-core');
const RAIZ = path.resolve(__dirname, '..', '..');
const argOf = (n, d) => { const h = process.argv.find((a) => a.startsWith(`--${n}=`)); return h ? h.slice(n.length + 3) : d; };
const SEGUNDOS = Math.max(10, Number(argOf('segundos', 40)));
const URL_BASE = argOf('url', 'http://localhost:8123/index.html');
// --knobs='{"X":false}' (2026-10-17): A/B de una autoridad; los knobs se ponen ANTES de que cargue la página.
const KNOBS = JSON.parse(argOf('knobs', '{}'));
const SUFIJO = argOf('sufijo', '');

async function generosDelMotor(navegador) {
  const pedidos = String(argOf('generos', '')).split(',').map((s) => s.trim()).filter(Boolean);
  if (pedidos.length) return pedidos;
  const pagina = await navegador.newPage();
  await pagina.goto(URL_BASE, { waitUntil: 'load', timeout: 180000 });
  const lista = await pagina.evaluate(() => {
    const tablas = window.AUTO_COMPOSER_GENRE_PROFILES || window.GENRE_MASTERING || {};
    return Object.keys(tablas).filter((g) => !/^(default|mixed)$/.test(g));
  });
  await pagina.close();
  return lista;
}

async function sonar(navegador, genero) {
  const pagina = await navegador.newPage();
  const consola = []; const erroresDePagina = [];
  pagina.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consola.push(m.type() + ': ' + m.text().slice(0, 200)); });
  pagina.on('pageerror', (e) => erroresDePagina.push(String(e).slice(0, 300)));
  const inicio = Date.now();
  try {
    if (Object.keys(KNOBS).length) await pagina.evaluateOnNewDocument((knobs) => { Object.assign(window, knobs); }, KNOBS);
    // Tareas largas del hilo principal (>50 ms) desde que se carga la página: el arranque limpio (F1.6) se mide aquí.
    await pagina.evaluateOnNewDocument(() => {
      window.__tareasLargasRonda = [];
      try { new PerformanceObserver((lista) => { for (const e of lista.getEntries()) window.__tareasLargasRonda.push({ t: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] }); } catch (e) { /* sin longtask */ }
    });
    await pagina.goto(`${URL_BASE}?g=${encodeURIComponent(genero)}`, { waitUntil: 'load', timeout: 180000 });
    await new Promise((r) => setTimeout(r, 3000));
    const tPlay = await pagina.evaluate((g) => { const t = performance.now(); document.getElementById('playBtn')?.click(); window.setAutoComposerEnabled?.(true); window.setAutoComposerGenre?.(g, { apply: true }); return t; }, genero);
    // PROMEDIO, NO FOTO (2026-10-17): el medidor lee ventanas de 43 ms; una sola lectura al final daba crestas de 3,4 y 6,4
    // en el mismo género según el instante. Se muestrea cada medio segundo y se promedia el último 60 % de la escucha.
    await pagina.evaluate(() => {
      window.__muestrasRonda = [];
      window.__relojRonda = setInterval(() => {
        const c = (typeof meterStatsCache !== 'undefined') ? meterStatsCache : {};
        if (typeof window.getMasterMeterStats === 'function') { try { window.getMasterMeterStats(); } catch (e) { /* el medidor no está */ } }
        if (Number.isFinite(c.lufsCorto) && c.lufsCorto > -90) window.__muestrasRonda.push({ lufs: c.lufsCorto, crest: c.crestDb, corr: c.correlation, corrSinGraves: c.correlacionSinGraves });
      }, 500);
    });
    await new Promise((r) => setTimeout(r, SEGUNDOS * 1000));
    const lectura = await pagina.evaluate((tPlay) => {
      clearInterval(window.__relojRonda);
      const muestras = (window.__muestrasRonda || []).slice(Math.floor((window.__muestrasRonda || []).length * 0.4));
      const media = (clave) => { const v = muestras.map((m) => Number(m[clave])).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined; };
      const mediaDeEnergia = (clave) => { const v = muestras.map((m) => Number(m[clave])).filter(Number.isFinite); return v.length ? 10 * Math.log10(v.reduce((a, b) => a + Math.pow(10, b / 10), 0) / v.length) : undefined; };
      const foto = (typeof meterStatsCache !== 'undefined') ? meterStatsCache : {};
      const c = { ...foto, lufsCorto: mediaDeEnergia('lufs') ?? foto.lufsCorto, crestDb: media('crest') ?? foto.crestDb, correlation: media('corr') ?? foto.correlation, correlacionSinGraves: media('corrSinGraves') ?? foto.correlacionSinGraves, muestras: muestras.length };
      const fallos = window.RedDeFallos ? window.RedDeFallos.fallos().map((f) => ({ donde: String(f.contexto || f.donde || ''), que: String(f.mensaje || f.message || ''), veces: f.veces || f.count || 1 })) : null;
      const registro = (window.PanelRegistro && typeof window.PanelRegistro.alarmas === 'function') ? window.PanelRegistro.alarmas() : null;
      return {
        horizonteS: window.state && window.state.scheduleAhead,
        generoMotor: window.state && window.state.autoComposerGenre, cara: window.state && window.state.autoComposerSongRecipe && window.state.autoComposerSongRecipe.name,
        estadoCtx: window.audioCtx && window.audioCtx.state, sr: window.audioCtx && window.audioCtx.sampleRate,
        lufsCorto: c.lufsCorto, picoVerdadero: c.picoVerdaderoReal, crest: c.crestDb, correlacion: c.correlation,
        correlacionSinGraves: c.correlacionSinGraves,   // medios y agudos solos: la anchura que se compara con un disco
        muestrasPromediadas: c.muestras,
        // Quién empuja el nivel (2026-10-17, F2.4): el trim del lazo, el drive del máster, el makeup real y cuánto
        // recorta el limitador. Sin esto una lectura de −10 LUFS no dice si la culpa es del lazo o de los buses.
        fase: window.state && window.state.autoComposerMacroPhase,
        trimDelLazo: window.state && window.state.autoDjMeterTrim,
        driveDelMaster: window.MASTER_LOUDNESS_DRIVE,
        makeup: (typeof masterCompMakeup !== 'undefined' && masterCompMakeup) ? masterCompMakeup.gain.value : null,
        limitadorDb: window.LimitadorDeMaster ? window.LimitadorDeMaster.estado().reduccionDb : null,
        objetivoLufs: window.state && window.state.autoDjLufsObjetivo,
        // ARRANQUE LIMPIO (F1.6): ticks del transporte que llegaron con su instante ya pasado (nota tarde, audible) y
        // tareas largas del hilo principal desde el play (las de >100 ms se cuentan aparte: pasan del horizonte).
        ticksTarde: window.__transportLateTickCount || 0,
        tareasLargas: (window.__tareasLargasRonda || []).filter((x) => x.t >= tPlay).map((x) => ({ s: +((x.t - tPlay) / 1000).toFixed(1), ms: x.ms })),
        fallos, registro,
        pistasFuera: (() => { try { return Object.entries(window.state.channels || {}).filter(([, ch]) => ch && ch.__fueraDeRegistro).map(([k]) => k); } catch (e) { return null; } })(),
      };
    }, tPlay);
    await pagina.close();
    return { genero, ok: true, segundos: Math.round((Date.now() - inicio) / 1000), ...lectura, consola: consola.slice(0, 20), erroresDePagina };
  } catch (error) {
    try { await pagina.close(); } catch (e) { /* ya cerrada */ }
    return { genero, ok: false, error: String(error).slice(0, 300), consola: consola.slice(0, 20), erroresDePagina };
  }
}

(async () => {
  const navegador = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  const generos = await generosDelMotor(navegador);
  console.log(`[ronda] ${generos.length} géneros × ${SEGUNDOS} s`);
  const resultados = [];
  for (const genero of generos) {
    const r = await sonar(navegador, genero);
    resultados.push(r);
    const nFallos = r.fallos ? r.fallos.length : '?';
    const largas = r.tareasLargas || []; const arranque = r.ok ? ` · tarde ${r.ticksTarde} · tareas>50ms ${largas.length} (>100: ${largas.filter((x) => x.ms > 100).length}, peor ${largas.reduce((m, x) => Math.max(m, x.ms), 0)} ms)` : '';
    console.log(`${genero.padEnd(16)} ${r.ok ? '✓' : '✗ ' + r.error} fallos ${nFallos} · consola ${r.consola.length} · pageerror ${r.erroresDePagina.length}${arranque}${r.lufsCorto !== undefined && r.lufsCorto !== null ? ` · LUFS ${Number(r.lufsCorto).toFixed(1)} · crest ${Number(r.crest).toFixed(1)} · corr ${Number(r.correlacion).toFixed(2)}${Number.isFinite(Number(r.correlacionSinGraves)) ? ' (sin graves ' + Number(r.correlacionSinGraves).toFixed(2) + ')' : ''}` : ''}`);
  }
  await navegador.close();
  // Lo recurrente primero: un fallo en varios géneros es del motor.
  const porFallo = {};
  for (const r of resultados) for (const f of (r.fallos || [])) { const clave = f.donde + ' — ' + f.que; (porFallo[clave] = porFallo[clave] || []).push(r.genero); }
  const porError = {};
  for (const r of resultados) for (const e of r.erroresDePagina.concat(r.consola.filter((c) => c.startsWith('error')))) { (porError[e] = porError[e] || []).push(r.genero); }
  const fecha = new Date().toISOString().slice(0, 10);
  const salidaJson = path.join(RAIZ, 'reportes', 'eval', `ronda-de-fallos-${fecha}${SUFIJO ? '-' + SUFIJO : ''}.json`);
  fs.mkdirSync(path.dirname(salidaJson), { recursive: true });
  fs.writeFileSync(salidaJson, JSON.stringify({ fecha: new Date().toISOString(), segundos: SEGUNDOS, resultados, porFallo, porError }, null, 1));
  const lineas = [`# Ronda de fallos — ${fecha} (${generos.length} géneros × ${SEGUNDOS} s)`, '',
    '## Fallos de RedDeFallos, por recurrencia', '',
    ...Object.entries(porFallo).sort((a, b) => b[1].length - a[1].length).map(([k, gs]) => `- **${gs.length}× ** ${k}  _(${gs.slice(0, 8).join(', ')}${gs.length > 8 ? '…' : ''})_`),
    '', '## Errores de página / consola', '',
    ...Object.entries(porError).sort((a, b) => b[1].length - a[1].length).map(([k, gs]) => `- **${gs.length}×** ${k.slice(0, 160)}  _(${gs.slice(0, 8).join(', ')})_`),
    '', '## Por género (LUFS corto · cresta · correlación L/R · cara)', '',
    ...resultados.map((r) => r.ok ? `- ${r.genero}: ${Number(r.lufsCorto).toFixed(1)} LUFS · cresta ${Number(r.crest).toFixed(1)} · corr ${Number(r.correlacion).toFixed(2)}${Number.isFinite(Number(r.correlacionSinGraves)) ? ' (sin graves ' + Number(r.correlacionSinGraves).toFixed(2) + ')' : ''} · ${r.cara || '?'} · fallos ${(r.fallos || []).length}` : `- ${r.genero}: ✗ ${r.error}`)];
  fs.writeFileSync(salidaJson.replace('.json', '.md'), lineas.join('\n') + '\n');
  console.log(`→ ${path.relative(RAIZ, salidaJson)} y .md · ${Object.keys(porFallo).length} fallos distintos · ${Object.keys(porError).length} errores distintos`);
})().catch((e) => { console.error(e); process.exit(1); });

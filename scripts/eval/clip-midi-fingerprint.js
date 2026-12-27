#!/usr/bin/env node
/**
 * HUELLA DETERMINISTA de refreshAutoDjManagedClipMidi (red del refactor de
 * funciones monstruo, 2026-07-09).
 *
 * Problema: la función genera las notas de TODOS los clips gestionados del
 * AutoDJ (3.4k líneas, decenas de ramas por rol/género) y no hay tests. Para
 * extraer helpers de forma MECÁNICA necesitamos probar equivalencia exacta:
 * mismo código de generación ⇒ mismas notas.
 *
 * Cómo: carga la app real en Chrome headless y, POR GÉNERO, en un ÚNICO
 * page.evaluate síncrono (sin awaits tras sembrar → ningún timer puede
 * intercalarse y robar tiradas):
 *   1. siembra Math.random con mulberry32(seed+índiceGénero),
 *   2. monta el AutoDJ igual que validate:autodj:browser (género clavado con
 *      manualLock, seed de arrangement, N compases de runAutoComposerBar),
 *   3. re-refresca todos los clips gestionados en ORDEN ESTABLE,
 *   4. hashea (FNV-1a) las notas resultantes [midi,start,dur,vel] por clip.
 *
 * Mismo seed + mismo código ⇒ mismo hash global. Un refactor que solo mueve
 * código NO puede cambiar el hash; si cambia, cambió el comportamiento (o el
 * ORDEN de consumo de Math.random, que para tirada sembrada es lo mismo).
 * Correr DOS veces sobre el mismo código antes de fiarse (verifica que no hay
 * fuentes de tiempo colándose): `--selfcheck` lo hace solo.
 *
 * Uso:
 *   node scripts/eval/clip-midi-fingerprint.js                # huella global
 *   node scripts/eval/clip-midi-fingerprint.js --selfcheck    # 2 pasadas, compara
 *   node scripts/eval/clip-midi-fingerprint.js --genres=jazz,celtic --bars=24
 *   node scripts/eval/clip-midi-fingerprint.js --out=/tmp/huella.json
 */
'use strict';
// NOTA de adjudicación (2026-07-10): las voces del TRIGGER comparten el PRNG
// sembrado con la GENERACIÓN — código nuevo en el trigger que consume
// Math.random (p.ej. el arco de respiración de V2) desplaza los draws de la
// generación posterior → hashes cambian SIN cambiar la lógica de notas (clase
// benigna: música igual de válida). Si un género diverge sin edición de su
// generación, sospechar de esto antes de bisecar. Mejora futura: PRNG separado
// para el trigger en el harness.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

function argVal(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const GENRES = String(argVal('genres',
  // Cobertura de ramas: electrónico, arp psy, jazz combo, latino combo, celta
  // modal/tonada, balcánico modal, árabe maqam, bach-bass (lofi), banda, ambient
  // + los géneros de las ramas extraídas del monstruo (acid 303, dark bell,
  // hiphop boombap, industrial perc, trance arp/pad, dnb liquid, ingravidez,
  // ska skank, funk chank, gypsy pompe, blues boogie, metal chug).
  'techno,psytrance,jazz,salsa,celtic,balkan,arabic,lofi,rock,ambient,hardtechno,reggaeton,'
  + 'acid,dark,hiphop,industrial,trance,drumandbass,ingravidez,ska,funk,gypsyswing,blues,metal,'
  + 'house,techhouse,deephouse,bossanova,jungle,raggamuffin'))   // +familia house (2026-07-09: generador de stab nuevo — al FINAL para no mover las semillas por índice de los 24 previos
  .split(',').map((g) => g.trim().toLowerCase()).filter(Boolean);
const BARS = Math.max(4, Number(argVal('bars', '24')) || 24);
const SEED = Number(argVal('seed', '20260709')) >>> 0;
const OUT = argVal('out', '');
const SELFCHECK = process.argv.includes('--selfcheck');
// --semilla-por-genero (2026-10-07, barrido nocturno): la semilla sale del NOMBRE del género, no de su posición en
// la lista. Con la de siempre (semilla + índice), añadir un género cambiaba la huella de todos los que van detrás;
// el barrido nocturno usa la huella de cada género como clave de caché y necesita que solo cambie si cambia su música.
const SEMILLA_POR_GENERO = process.argv.includes('--semilla-por-genero');
function semillaDelGenero(genero, indice) {
  if (!SEMILLA_POR_GENERO) return (SEED + indice * 1013904223) >>> 0;
  let mezcla = SEED >>> 0;
  for (const caracter of String(genero)) mezcla = Math.imul(mezcla ^ caracter.charCodeAt(0), 16777619) >>> 0;
  return mezcla;
}
// --knobs='{"X":false}' fija knobs window.* ANTES de que cargue la app (2026-10-06): con los knobs
// nuevos apagados la huella debe salir IDÉNTICA a la de antes del cambio — así se prueba que el
// cambio está bien aislado detrás de su knob, y se atribuye qué géneros mueve cada uno.
const KNOBS = JSON.parse(argVal('knobs', '{}'));
const PORT = 8171;

// Cada pasada usa NAVEGADOR FRESCO: dentro de una misma instancia, la primera
// pasada deja huella (localStorage, IndexedDB de modelos, caché HTTP) que
// cambia la disponibilidad de recursos en la segunda → falsos "no determinista".
// Verificado: dos INVOCACIONES separadas del script son byte-idénticas.
async function fingerprintOnce() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream', '--incognito'],
  });
  try {
    return await fingerprintPasada(browser);
  } finally {
    await browser.close();
  }
}

async function fingerprintPasada(browser) {
  const porGenero = [];
  for (let gi = 0; gi < GENRES.length; gi += 1) {
    const genre = GENRES[gi];
    const page = await browser.newPage();
    // RELOJES CONGELADOS antes de que cargue la app: la generación consulta
    // Date.now/performance.now/audioCtx.currentTime (throttles, cooldowns,
    // fases) y eso hacía la huella no determinista (6/12 géneros flapeaban
    // entre dos pasadas del MISMO código). Reloj fijo ⇒ decisiones fijas.
    await page.evaluateOnNewDocument((knobs) => { Object.assign(window, knobs); }, KNOBS);
    await page.evaluateOnNewDocument(() => {
      // GROOVE APRENDIDO FUERA: llena una tabla interna (LEARNED_GROOVE) sin API
      // de readiness → imposible esperar a que esté; entre dos pasadas podía
      // estar cargado o no (hihat con velocities distintas). Estado constante.
      window.LEARNED_GROOVE_ENABLED = false;
      // EL POOL DE PROGRESIONES APRENDIDAS, SEMBRADO (2026-10-06): se muestrea AL CARGAR el modelo
      // de acordes con el Math.random compartido —antes de que esta vara siembre el suyo—, y el GA
      // de chord-fitness igual. Entre dos pasadas salía otro pool y el plan de frases elegía otra
      // progresión: mismas tiradas, mismo ritmo, otras raíces (cazado con FINGERPRINT_DUMP=1:
      // solo cambiaban activeProgressionDegrees). El knob existe desde el 09-16 para el motor.
      window.LEARNED_PROGRESSIONS_SEED = 20260916;
      const INSTANTE_FIJO = 1750000000000; // época arbitraria, constante
      Date.now = () => INSTANTE_FIJO;
      const DateReal = Date;
      // new Date() sin argumentos → instante fijo; con argumentos, normal.
      // eslint-disable-next-line no-global-assign
      Date = new Proxy(DateReal, {
        construct(target, args) { return args.length ? new target(...args) : new target(INSTANTE_FIJO); },
      });
      Date.now = () => INSTANTE_FIJO;
      if (window.performance) window.performance.now = () => 123456.789;
      const proto = (window.BaseAudioContext || window.AudioContext || {}).prototype;
      if (proto) {
        try {
          Object.defineProperty(proto, 'currentTime', { get() { return 42.0; }, configurable: true });
          // El hilo de audio flipa suspended→running en un instante REAL-TIME
          // distinto en cada pasada, y hay código que ramifica según ctx.state
          // (cazado: divergencia de 2 tiradas del PRNG en bar1). Siempre running.
          Object.defineProperty(proto, 'state', { get() { return 'running'; }, configurable: true });
        } catch (_e) { /* si no se puede, la huella lo delatará */ }
      }
      // ANALYSERS CONGELADOS: los medidores (loudness, presence-guard, auto-mix)
      // leen audio VIVO — ruido real que se cuela en decisiones durante el
      // bootstrap. Lecturas constantes ⇒ decisiones constantes.
      const analyserProto = window.AnalyserNode && window.AnalyserNode.prototype;
      if (analyserProto) {
        analyserProto.getByteFrequencyData = function (arr) { arr.fill(0); };
        analyserProto.getByteTimeDomainData = function (arr) { arr.fill(128); };
        analyserProto.getFloatFrequencyData = function (arr) { arr.fill(-100); };
        analyserProto.getFloatTimeDomainData = function (arr) { arr.fill(0); };
      }
    });
    await page.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForFunction(
      () => window.state && window.ensureAutoDjArrangementSeed && window.refreshAutoDjManagedClipMidi,
      { timeout: 45000 },
    );
    // ESTABILIZAR CARGAS PEREZOSAS: los modelos n-gram se cargan async (diferidos
    // a primer gesto). Si una pasada los tiene y la otra no, la generación del
    // lead difiere sin que el código haya cambiado (cazado: jazz guitar_lead con
    // 10 vs 7 notas). Se fuerza la carga y se ESPERA a isReady() de todos.
    await page.evaluate(() => {
      try { window.scheduleModelLoad?.flushNow?.(); } catch (_e) { /* seguir */ }
      // Dispara la carga diferida simulando el primer gesto si hace falta.
      try { document.body?.dispatchEvent(new Event('pointerdown', { bubbles: true })); } catch (_e) { /* seguir */ }
    });
    await page.waitForFunction(() => {
      const listos = ['MelodyNgramSampler', 'ChordNgramSampler', 'DrumsPositionalSampler', 'BassNgramSampler']
        .map((nombre) => window[nombre]);
      return listos.every((s) => !s || typeof s.isReady !== 'function' || s.isReady());
    }, { timeout: 30000 }).catch(() => { /* sin modelos también es un estado válido y estable si es consistente */ });
    await new Promise((r) => setTimeout(r, 2500));
    // EL MISMO PUNTO DE PARTIDA QUE EL MOTOR (2026-10-06). Esta espera fija era la causa del «NO
    // DETERMINISTA» del selfcheck: el compositor ramifica por isBankCached y por las precargas en
    // vuelo (reroll-song-variation: el solista pide su banco frío solo si no hay otra precarga), y a
    // los 2,5 s unas pasadas tenían la paleta cacheada y otras no. Dos invocaciones separadas sí
    // coincidían byte a byte; la segunda pasada del selfcheck llegaba con el disco caliente y otro
    // estado. Se espera a lo mismo que Motor.preparar: la paleta del género en caché, ninguna carga
    // de banco viva y la batería real decidida.
    await page.evaluate(async (genre) => {
      const espera = (cond, maxMs) => new Promise((res) => {
        const inicio = Date.now(); // congelado: se usa performance real de Node vía contador
        let vueltas = 0;
        const tic = () => { if (cond() || (vueltas += 1) * 200 > maxMs) res(); else setTimeout(tic, 200); };
        tic(); void inicio;
      });
      const bancos = (window.AUTO_COMPOSER_GENRE_BANKS && window.AUTO_COMPOSER_GENRE_BANKS[genre]) || [];
      const enCache = (b) => typeof window.isBankCached === 'function' && window.isBankCached(b);
      const pendientes = () => bancos.filter((b) => !enCache(b));
      if (pendientes().length && typeof window.preloadInstrumentBanks === 'function') {
        try { await window.preloadInstrumentBanks(pendientes()); } catch (e) { /* se espera abajo */ }
      }
      const cargasVivas = () => ((typeof window.precargasDeBancosActivas === 'function') ? window.precargasDeBancosActivas() : 0) > 0
        || ((typeof window.cargasDeBancoEnVuelo === 'function') ? window.cargasDeBancoEnVuelo() : 0) > 0;
      await espera(() => !pendientes().length && !cargasVivas(), 60000);
      if (typeof window.enableRealDrums === 'function') {
        try { await window.enableRealDrums(); } catch (e) { /* sin kit: el estado es el mismo en las dos pasadas */ }
      }
      await espera(() => !cargasVivas(), 20000);
      // Y LOS MODELOS APRENDIDOS (lo que de verdad cambiaba: el bajo salía con OTRAS raíces entre
      // pasadas, mismas tiradas de azar, mismo ritmo — la progresión la decide el modelo de acordes
      // si ya está cargado, y en la segunda pasada, con el disco caliente, ya lo estaba).
      try { if (typeof window.scheduleModelLoad === 'function' && typeof window.scheduleModelLoad.flushNow === 'function') window.scheduleModelLoad.flushNow(); } catch (e) { /* sin planificador */ }
      const muestreadores = ['MelodyNgramSampler', 'ChordNgramSampler', 'DrumsPositionalSampler', 'BassNgramSampler']
        .map((nombre) => window[nombre]).filter((m) => m && typeof m.isReady === 'function');
      await espera(() => muestreadores.every((m) => m.isReady()), 60000);
      if (window.ChordNgramSampler && typeof window.ChordNgramSampler.injectLearnedProgressions === 'function') {
        try { window.ChordNgramSampler.injectLearnedProgressions(); } catch (e) { /* igual en las dos pasadas */ }
      }
    }, genre);
    if (process.env.FINGERPRINT_DUMP) {
      await page.evaluate(() => { window.__FINGERPRINT_DUMP = true; });
    }
    const resultado = await page.evaluate(({ genre, bars, seed }) => {
      // mulberry32: PRNG sembrado, suficiente y minúsculo. El contador de
      // tiradas sirve de trazador: si dos pasadas divergen, el primer punto de
      // control con contador distinto delata dónde entra el no-determinismo.
      // EL GÉNERO DEL SUBSISTEMA, FIJADO ANTES DE SEMBRAR (2026-10-30, huella de house que salía en dos estados
      // —38064923 / f2ccc8d7— según la carga de la máquina). AutoDJSubsystem.setGenre sortea escala y raíz solo si el
      // género CAMBIA, y el género de partida lo deja la inicialización de la página (y su localStorage), que bajo
      // carga a veces ha terminado y a veces no: dos tiradas de más dentro de applyImmediate y toda la canción se
      // corre. Con el género ya puesto aquí, fuera del azar sembrado, la llamada de dentro es siempre la misma.
      try {
        const subsistema = (typeof AutoDJSubsystem !== 'undefined') ? AutoDJSubsystem : window.AutoDJSubsystem;
        const mapear = (typeof mapGenreForAutoDjSubsystem === 'function') ? mapGenreForAutoDjSubsystem : ((g) => g);
        if (subsistema && typeof subsistema.setGenre === 'function') subsistema.setGenre(mapear(genre), { origin: 'app' });
      } catch (_e) { /* sin subsistema: nada que fijar */ }
      let prngState = seed >>> 0;
      let tiradas = 0;
      Math.random = function seededRandom() {
        tiradas += 1;
        prngState |= 0; prngState = (prngState + 0x6D2B79F5) | 0;
        let t = Math.imul(prngState ^ (prngState >>> 15), 1 | prngState);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const puntosControl = [];
      const marca = (etiqueta) => puntosControl.push(`${etiqueta}=${tiradas}`);

      const STEPS = window.STEPS || 16;
      window.AUTODJ_DJ_BLEND = false;
      window.pickNextAutoComposerGenre = () => genre;
      window.state.autoComposerGenre = genre;
      window.state.autoComposerPendingGenre = null;
      window.state.autoComposerGenreManualLock = true;
      window.state.autoComposerLockedGenre = genre;
      window.state.autoComposerEnabled = true;
      window.state.autoComposerSongwriterMode = true;
      window.state.autoComposerSongLengthBars = Math.max(64, bars);
      window.state.autoComposerLongFormBars = Math.max(64, bars);
      window.state.playing = true;
      window.state.playbackStepCounter = 0;
      // EL NÚMERO DE CANCIÓN, FIJO (2026-10-06). Desde e18f6084 cada arranque cae en un punto al azar de
      // la rueda —antes de que esta vara siembre Math.random—, y la gramática armónica y la progresión
      // por sección se siembran por (género, nº de canción): mismas tiradas, mismo ritmo, OTRAS raíces.
      window.state.autoComposerSongCounter = 7;
      marca('inicio');
      try { window.setAutoComposerEnabled?.(true); } catch (_e) { /* seguir */ }
      marca('enabled');
      try { window.applyAutoComposerGenreImmediate?.(genre); } catch (_e) { /* seguir */ }
      marca('applyImmediate');
      try { window.ensureAutoDjHandsFreeState?.({ forceSeed: true, seedBars: Math.max(64, bars) }); } catch (_e) { /* seguir */ }
      marca('handsFree');
      try { window.ensureAutoDjArrangementSeed?.({ bars: Math.max(64, bars) }); } catch (_e) { /* seguir */ }
      marca('seed');

      // SIN BAR-LOOP: el bootstrap es determinista hasta aquí (verificado con el
      // contador de tiradas: 'seed' idéntico entre pasadas), pero runAutoComposerBar
      // consume ~120k tiradas/compás con ENTRADAS VIVAS del motor (estado del ctx,
      // medidores, timers) — imposible de congelar del todo. La huella no lo
      // necesita: el seed ya creó la parrilla de clips gestionados; fijamos a mano
      // los campos de estado que refreshAutoDjManagedClipMidi lee y listo.
      window.state.autoComposerPhraseRoot = 57;
      window.state.autoComposerBandChordRoot = 57;
      window.state.autoComposerKeyShift = 0;
      window.state.autoComposerMacroPhase = 'peak';
      window.state.autoComposerCycleCounter = 8;
      window.state.autoComposerGenre = genre;
      window.state.autoComposerPendingGenre = null;
      window.state.playing = true;
      window.state.playbackStepCounter = 0;
      marca('estadoFijado');

      // Refresco final en ORDEN ESTABLE (trackId, startBar, id) de TODOS los
      // clips midi gestionados — drums incluidos (sus ramas también son presa).
      const gestionados = (window.arrangementState?.clips || [])
        .filter((c) => c && c.__autoDjManaged && !(typeof window.isAudioArrangementClip === 'function' && window.isAudioArrangementClip(c)))
        .sort((a, b) => String(a.trackId).localeCompare(String(b.trackId))
          || (Number(a.startBar) || 0) - (Number(b.startBar) || 0)
          || String(a.id).localeCompare(String(b.id)));
      const filas = [];
      for (const clip of gestionados) {
        let ok = false;
        try { ok = window.refreshAutoDjManagedClipMidi(clip); } catch (err) { filas.push(`ERR:${clip.trackId}:${err.message}`); continue; }
        const midiClip = window.getMidiClip?.(clip.midiClipId);
        // Campos reales de las notas de midiClip: pitch/startStep/durationSteps/
        // velocity/microShift (ver notes.push en refresh-managed-clip-midi.js).
        const notas = (midiClip?.notes || [])
          .map((n) => [
            Number(n.pitch ?? n.midi ?? n.note) || 0,
            Number(n.startStep ?? n.start) || 0,
            Math.round((Number(n.durationSteps ?? n.duration) || 0) * 1e4) / 1e4,
            Math.round((Number(n.velocity) || 0) * 1e4) / 1e4,
            Math.round((Number(n.microShift) || 0) * 1e4) / 1e4,
          ])
          .sort((x, y) => x[1] - y[1] || x[0] - y[0]);
        filas.push(`${clip.trackId}@${clip.startBar}#${ok ? 1 : 0}:${JSON.stringify(notas)}`);
      }
      // FNV-1a 32 bits sobre el volcado del género.
      let hash = 0x811c9dc5;
      const texto = filas.join('\n');
      for (let i = 0; i < texto.length; i += 1) {
        hash ^= texto.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
      }
      const totalNotas = filas.reduce((acc, f) => acc + (f.split('"').length - 1), 0);
      return {
        clips: filas.length,
        totalNotas,
        hash: (hash >>> 0).toString(16),
        filas: window.__FINGERPRINT_DUMP ? filas : undefined,
        puntosControl: window.__FINGERPRINT_DUMP ? puntosControl : undefined,
        estado: window.__FINGERPRINT_DUMP ? (() => {
          const st = window.state || {};
          const receta = (typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null) || st.autoComposerSongRecipe || {};
          const primerBajo = gestionados.find((c) => c.trackId === 'bass');
          const midiBajo = primerBajo && window.getMidiClip?.(primerBajo.midiClipId);
          return {
            cancion: st.autoComposerSongCounter, escala: st.autoComposerScale, escalaCancion: st.autoComposerSongScale,
            receta: receta.name, forma: st.autoComposerSongForm, emocion: st.autoComposerEmotion || st.autoComposerEmotionKey,
            grados: JSON.stringify(st.activeProgressionDegrees || null), sello: JSON.stringify(st.activeProgressionStamp || null),
            kitReal: st.realDrumsEnabled, raicesBajo: JSON.stringify((midiBajo && midiBajo.__chordRootPerBar) || null),
            leadBank: st.autoComposerSessionLeadBank, leadPreset: st.autoComposerSessionLeadPreset,
            modelos: ['MelodyNgramSampler', 'ChordNgramSampler', 'DrumsPositionalSampler', 'BassNgramSampler'].map((n) => (window[n] && window[n].isReady && window[n].isReady()) ? 1 : 0).join(''),
            // Si una pasada compone con cargas aún vivas (una vez, bajo carga de disco, 10-06), aquí se ve.
            cargasVivas: ((typeof window.precargasDeBancosActivas === 'function') ? window.precargasDeBancosActivas() : -1)
              + '/' + ((typeof window.cargasDeBancoEnVuelo === 'function') ? window.cargasDeBancoEnVuelo() : -1),
            bancosFrios: ((window.AUTO_COMPOSER_GENRE_BANKS && window.AUTO_COMPOSER_GENRE_BANKS[genre]) || [])
              .filter((b) => !(typeof window.isBankCached === 'function' && window.isBankCached(b))).join(','),
          };
        })() : undefined,
      };
    }, { genre, bars: BARS, seed: semillaDelGenero(genre, gi) });
    porGenero.push({ genre, ...resultado });
    await page.close();
  }
  // Hash global = FNV sobre los hashes por género.
  let hashGlobal = 0x811c9dc5;
  const resumen = porGenero.map((r) => `${r.genre}:${r.hash}:${r.clips}`).join('|');
  for (let i = 0; i < resumen.length; i += 1) {
    hashGlobal ^= resumen.charCodeAt(i);
    hashGlobal = Math.imul(hashGlobal, 0x01000193);
  }
  return { porGenero, hashGlobal: (hashGlobal >>> 0).toString(16) };
}

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: repo, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  try {
    const primera = await fingerprintOnce();
    for (const r of primera.porGenero) {
      console.log(`  ${r.genre.padEnd(12)} clips=${String(r.clips).padStart(3)} hash=${r.hash}`);
    }
    console.log(`HUELLA GLOBAL: ${primera.hashGlobal}`);
    if (SELFCHECK) {
      const segunda = await fingerprintOnce();
      const iguales = segunda.hashGlobal === primera.hashGlobal;
      console.log(`SELFCHECK: ${iguales ? 'DETERMINISTA ✓' : `NO DETERMINISTA ✗ (${segunda.hashGlobal})`}`);
      if (!iguales) {
        for (let i = 0; i < primera.porGenero.length; i += 1) {
          if (primera.porGenero[i].hash !== segunda.porGenero[i].hash) {
            console.log(`  difiere: ${primera.porGenero[i].genre}`);
            // Con FINGERPRINT_DUMP=1: los puntos de control y los primeros clips que cambian.
            const A = primera.porGenero[i].filas || [];
            const B = segunda.porGenero[i].filas || [];
            if (A.length || B.length) {
              console.log(`    control 1: ${(primera.porGenero[i].puntosControl || []).join(' ')}`);
              console.log(`    control 2: ${(segunda.porGenero[i].puntosControl || []).join(' ')}`);
              const e1 = primera.porGenero[i].estado || {};
              const e2 = segunda.porGenero[i].estado || {};
              for (const clave of Object.keys(e1)) if (String(e1[clave]) !== String(e2[clave])) console.log(`    estado.${clave}: ${String(e1[clave]).slice(0, 120)}  ≠  ${String(e2[clave]).slice(0, 120)}`);
              let vistos = 0;
              for (let k = 0; k < Math.max(A.length, B.length) && vistos < 3; k += 1) {
                if (A[k] === B[k]) continue;
                vistos += 1;
                console.log(`    clip ${k}\n      1: ${String(A[k]).slice(0, 200)}\n      2: ${String(B[k]).slice(0, 200)}`);
              }
            }
          }
        }
        process.exitCode = 1;
      }
    }
    if (OUT) fs.writeFileSync(OUT, JSON.stringify(primera, null, 1));
  } finally {
    server.kill('SIGTERM');
  }
})();

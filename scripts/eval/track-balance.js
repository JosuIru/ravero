#!/usr/bin/env node
/**
 * BALANCE POR PISTA (headless, audio real) — "¿cada pista suena adecuadamente?"
 * ============================================================================
 * Mide, por género y POR PISTA, tres cosas que ni el render-audit (máster) ni
 * auditAudibleStems (3 buses) separan:
 *
 *   1) VOLUMEN — contribución acústica real: SOLO secuencial (se mutean todos
 *      los canales salvo uno vía channel.muted, respetado por
 *      track-step-trigger:154) y RMS del máster unos segundos.
 *   2) MELODÍA — nº de notas vivas en los clips de la pista (¿tiene material,
 *      o su silencio es un veto del plan de capas / un bug de generación?).
 *   3) TONO/REGISTRO — centroide espectral del solo (¿el bajo vive en graves,
 *      el lead en medios? un lead con centroide de sub = registro plegado mal).
 *
 * Veredictos por pista (relativos al nivel de drums del mismo género):
 *   ATRONA     solo > drums + 3 dB          (tapa al resto)
 *   ENTERRADA  solo < drums − 12 dB con notas (no compite con el beat)
 *   MUDA       solo ≈ suelo con notas        (tiene material pero no suena: bug)
 *   OJO bass con banco REAL (tuba/cello/upright…): sus voces salen por
 *   instrumentOutSum (trigger-one-shot ~1096, gotcha bass-placeholder), así que
 *   el solo del canal bass las mutea → MUDA de bass-por-banco es ARTEFACTO del
 *   método (verificado 2026-07-10: tuba orchestral suena en mezcla, muda en solo).
 *
 *   OJO 2 — BAJO POR WORKLET EDM (2026-07-27, mismo tipo de punto ciego). En los
 *   géneros con perfil EDM el bajo se dispara por triggerDrumViaWorklet
 *   ("subbass"/"wobble", trigger-bass.js ~205) y sale por drumsBus, NO por
 *   channels.bass. Consecuencias, las dos malas para este validador:
 *     · el solo del canal bass NO captura ese bajo → sale ENTERRADA/MUDA falsa
 *       (medido: drill bass a −58 dB con 61 notas, y drill es alias de trap, cuyo
 *       808 vive en el sub POR DISEÑO — no había ningún bug que arreglar);
 *     · y al revés: como drumsBus no es un canal muteable, lo que suene por él
 *       puede COLARSE en el solo de otra pista (sospecha, no confirmada: el bass
 *       de techno midió −17.8 dB con centroide 6013 Hz, y un sub no tiene un
 *       centroide de 6 kHz — eso parece percusión colada, no bajo).
 *   Mientras esto no se resuelva, NINGÚN veredicto sobre el canal bass de un
 *   género EDM es de fiar. Los géneros afectados son los de EDM_GENRE_PROFILES +
 *   sus alias (edm-engine.js): house, techno, trance, dubstep, trap, drill,
 *   dnb/drumandbass, jungle, reggaeton, hiphop, synthwave, acid, gabber…
 *   Pendiente en el plan (docs/historico/planes-cumplidos/plan-mejoras-2026-07-27.md, Fase 8).
 *   SIN-NOTAS  0 notas vivas                 (¿veto del plan esperado, o género roto?)
 *
 * Uso:  node scripts/eval/track-balance.js [--genres=trap,hiphop] [--settle=20] [--semilla=N]
 *       OJO: --genres necesita el IGUAL. Sin él se mide la lista por defecto y
 *       crees estar midiendo otra cosa.
 *
 * PARA ADJUDICAR (receta medida el 2026-08-08, no te fíes de la config por defecto):
 *       --semilla=N --measure=10 --settle=30
 * Con los valores por defecto (ventana de 3 s, sin semilla) dos pasadas del MISMO
 * código dieron la batería de techno a −19,1 / −26,5 / −26,2 dB: siete decibelios de
 * ruido, más que casi cualquier efecto que se quiera medir, y basta para inventarse
 * un "ATRONA" que no existe. Con la receta de arriba, las mismas dos pasadas dan
 * −20,0 y −19,7 (0,3 dB). El ruido tenía dos fuentes y hacen falta las dos curas:
 * el sorteo por canción (lo fija --semilla) y la ventana de RMS corta (--measure).
 *       [--measure=3] [--out=reportes/track-balance.json]
 *       [--cara=RECETA]  fija la cara de cada canción (va al JSON como caraMedida)
 *       [--por-bus]  géneros de club: melódicas en el bus de música y batería en el suyo (sin fuga de drumsBus)
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

// --raiz=DIR (11-04): servir otro árbol (un worktree con el código de otro día) para un A/B de la misma vara.
const repo = (process.argv.find((a) => a.startsWith('--raiz=')) || '').slice(7) || path.resolve(__dirname, '..', '..');
// --alma=GENERO [--mezcla=0.4] (11-04, el usuario: «a muchos instrumentos les pasa en la mezcla»): mide el balance CON la
// mezcla puesta. Se fija justo antes de cada reroll de canción, como fusion-base-real.js: el arnés aplica el género (que limpia
// el estado de mezcla) y después rerollea; fijada antes, la receta nacería sin alma.
const ALMA = (process.argv.find((a) => a.startsWith('--alma=')) || '').slice(7);
const CANTIDAD_DE_MEZCLA = Number((process.argv.find((a) => a.startsWith('--mezcla=')) || '').slice(9)) || 0.4;
// --cara=RECETA (11-04, el usuario: «volúmenes variables entre instrumentos entre géneros y caras»): fija la cara de cada canción
// con forceSongRecipe justo antes del reroll, igual que --alma. Sin ella la semilla no cambiaba de cara y cada género se medía
// en una sola. La cara que de verdad sonó va al JSON (caraMedida) y, si no es la pedida, se avisa: medir otra cara es peor que no medir.
const CARA = (process.argv.find((a) => a.startsWith('--cara=')) || '').slice(7);
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

const argVal = (name, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split('=').slice(1).join('=') : def;
};
const GENRES = String(argVal('genres', 'trap,hiphop,synthwave,techno')).split(',').map((s) => s.trim()).filter(Boolean);
const SETTLE_S = Number(argVal('settle', 20)) || 20;
const ANY_PHASE = process.argv.includes('--anyphase');
const POR_BUS = process.argv.includes('--por-bus');   // ver «--por-bus» en la página: cada pista medida en su bus
const PHASE_WAIT_S = Number(argVal('phasewait', 0)) || 0;
const MEASURE_S = Number(argVal('measure', 3)) || 3;
// --knobs='{"X":false}' (2026-10-07): knobs window.* fijados ANTES de cargar la app, para atribuir un cambio de
// nivel a un cambio concreto (misma idea que clip-midi-fingerprint.js).
const KNOBS = JSON.parse(argVal('knobs', '{}'));
const OUT = path.resolve(repo, argVal('out', 'reportes/track-balance.json'));
// SEMILLA (2026-08-08). Sin ella esta medida NO es adjudicable: repitiendo la misma
// pasada sobre el MISMO código, la batería de techno salió a −19,1 / −26,5 / −26,2 dB
// — siete decibelios de ruido, más que casi cualquier efecto que se quiera medir. La
// causa es el sorteo por canción (receta, progresión, timbres), no el motor. Con
// --semilla=N se fija Math.random antes de que arranque la app y dos pasadas son
// comparables, que es lo que hace falta para un A/B de mezcla. Mismo truco que ya
// usaban las demás sondas del proyecto. Sin --semilla se comporta como siempre.
const SEMILLA = Number(argVal('semilla', 0)) || 0;

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
function startServer() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const file = path.join(repo, rel);
      if (!file.startsWith(repo) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
}

async function medirGenero(page, genre, settleS, measureS) {
  return page.evaluate(async ({ genre, settleS, measureS }) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const state = window.state || {};
    // SETTER CANÓNICO (2026-07-12): fijar el género a pelo dejaba los VIRTUALES
    // (orbita/sueno) como "género fantasma" — sin la reescritura a ingravidez+flag
    // los ~500 lookups no reconocen el género y la medición no mide el modo real
    // (gotcha documentado del setter). El setter resuelve también el lock correcto.
    if (typeof window.setAutoComposerGenre === 'function') {
      window.setAutoComposerGenre(genre, { apply: true });
    } else {
      state.autoComposerGenre = genre;
    }
    state.autoComposerGenreManualLock = true;
    state.autoComposerLockedGenre = String(state.autoComposerGenre || genre);
    state.autoComposerIntensity = 0.55;
    try { if (window.audioCtx?.state === 'suspended') await window.audioCtx.resume(); } catch (_e) {}
    if (typeof window.setAutoComposerEnabled === 'function') window.setAutoComposerEnabled(true);
    let waited = 0;
    while (waited < 25000) {
      try { if (window.audioCtx?.state === 'suspended') await window.audioCtx.resume(); } catch (_e) {}
      if (state.playing && (window.masterOutputGain || window.masterBus) && window.audioCtx?.state === 'running') break;
      await wait(500); waited += 500;
    }
    if (!state.playing) return { error: 'no arrancó el transporte' };
    await wait(settleS * 1000);   // aterrizaje real del género (bancos + composición)
    // ESPERAR A LA FASE DE CUERPO (2026-07-09): con settle corto la medición caía
    // en la INTRO, donde la respiración ENTIERRA el backing a propósito → "banda
    // MUDA"/"orquestal por debajo" eran en parte artefacto de fase. Se espera (tope
    // +30 s) a groove/peak/drop/build para medir la canción en su cuerpo. Knob:
    // --anyphase (window.__BALANCE_ANY_PHASE) recupera el comportamiento anterior.
    if (!window.__BALANCE_ANY_PHASE) {
      const esFaseCuerpo = () => /^(groove|peak|drop|build)$/.test(String(state.autoComposerMacroPhase || '').toLowerCase());
      // 30s→75s (2026-07-09): lofi/ambient/cinematic/newage tienen intros que
      // duran más de 30 s a su tempo → se medían en intro (backing vetado) y
      // producían falsos MUDA. Knob: --phasewait=N (segundos).
      const topeFaseMs = Number(window.__BALANCE_PHASE_WAIT_S) > 0 ? Number(window.__BALANCE_PHASE_WAIT_S) * 1000 : 75000;
      const topeFase = Date.now() + topeFaseMs;
      while (!esFaseCuerpo() && Date.now() < topeFase) await wait(1000);
    }
    // EL TÉCNICO DE DUB CALLA PISTAS ENTERAS (2026-12-21): en dub (y en reggae roots/dub) calla grupos enteros por frases
    // de 4 compases, cortando el audio del canal. Si la ventana cae en una de esas tomas, el «solo» de la pista mide el
    // suelo y sale «enterrada a −29 dB» (brass y chords al MISMO −29,2 el 12-21: los dos callados en esa toma). Sin
    // cambiar nada, la gravedad de dub saltaba 19 → 45 de una noche a otra (±28,7 con el mismo commit el 12-19).
    // El balance pregunta a qué nivel suena una pista cuando toca, y los huecos son un gesto del género, no un problema de
    // nivel: durante la medida la mesa se queda entera.
    if (window.TecnicoDeDub?.ajustes) window.TecnicoDeDub.ajustes.activo = false;

    const ctx = window.audioCtx;
    const tap = ctx.createAnalyser();
    tap.fftSize = 2048; tap.smoothingTimeConstant = 0;
    (window.masterOutputGain || window.masterBus).connect(tap);
    // --por-bus (2026-11-03): en los géneros de club la batería va por drumsBus, que channel.muted no calla, y se colaba en el
    // «solo» de cada pista melódica (suelo −34/−41 dB y centroides de 7-8 kHz en TODAS las pistas de sinte: los platos). Con
    // --por-bus las melódicas, el suelo y las colas se miden en la salida del bus de música (musicBusPostGainNode) y la batería
    // en drumsBus: cada una en su bus, las dos antes del máster. La referencia de la mezcla sigue en el máster.
    const porBus = window.__BALANCE_POR_BUS === true && window.musicBusPostGainNode && window.drumsBus;
    const tapMusica = porBus ? ctx.createAnalyser() : null;
    const tapBateria = porBus ? ctx.createAnalyser() : null;
    if (porBus) {
      for (const analizador of [tapMusica, tapBateria]) { analizador.fftSize = 2048; analizador.smoothingTimeConstant = 0; }
      window.musicBusPostGainNode.connect(tapMusica);
      window.drumsBus.connect(tapBateria);
    }
    const puntoPorDefecto = porBus ? 'musica' : 'master';
    const timeBuf = new Float32Array(tap.fftSize);
    const espectroBuf = new Float32Array(tap.frequencyBinCount);
    const BANDAS_HZ = [[88, 177], [177, 354], [354, 707], [707, 1414], [1414, 2828], [2828, 5657], [5657, 11314]];   // octavas de 125 Hz a 8 kHz
    const freqBuf = new Uint8Array(tap.frequencyBinCount);
    const dbDe = (rms) => (rms > 0 ? 20 * Math.log10(rms) : -120);

    async function medir(segundos, punto = puntoPorDefecto) {
      const analizador = (punto === 'musica' && tapMusica) || (punto === 'bateria' && tapBateria) || tap;
      const rmsVentanas = [];
      const bandasPorVentana = [];   // potencia por banda de cada ventanita (ver EN SU BANDA, abajo)
      let centroidSum = 0; let centroidN = 0;
      let picoRms = 0;   // pico de ventana: capa RALA pero audible (pluck) da pico alto con RMS medio bajo
      const fin = performance.now() + segundos * 1000;
      while (performance.now() < fin) {
        analizador.getFloatTimeDomainData(timeBuf);
        let sum = 0;
        for (let i = 0; i < timeBuf.length; i += 1) sum += timeBuf[i] * timeBuf[i];
        const rmsVentana = Math.sqrt(sum / timeBuf.length);
        rmsVentanas.push(rmsVentana);
        if (rmsVentana > picoRms) picoRms = rmsVentana;
        analizador.getByteFrequencyData(freqBuf);
        const binHz = ctx.sampleRate / tap.fftSize;
        let e = 0; let w = 0;
        for (let i = 0; i < freqBuf.length; i += 1) { const m = freqBuf[i] / 255; e += m; w += m * i * binHz; }
        if (e > 0.5) { centroidSum += w / e; centroidN += 1; }
        analizador.getFloatFrequencyData(espectroBuf);
        bandasPorVentana.push(BANDAS_HZ.map(([desde, hasta]) => {
          let potencia = 0;
          for (let i = Math.max(1, Math.floor(desde / binHz)); i < Math.min(espectroBuf.length, Math.ceil(hasta / binHz)); i += 1) potencia += Math.pow(10, espectroBuf[i] / 10);
          return potencia;
        }));
        await wait(50);
      }
      const mean = Math.sqrt(rmsVentanas.reduce((a, v) => a + v * v, 0) / Math.max(1, rmsVentanas.length));
      // EL NIVEL MIENTRAS SUENA (2026-11-15). La media cuenta los silencios: una voz que toca a ratos salía «enterrada» o
      // «muda» aunque se oyera (medido con render offline: los metales de ska −4,8 dB bajo la mezcla cuando suenan y la
      // vara los dio por mudos a −61,8; la guitarra solista de funk toca el 2 % y salió a −72). Activas = las ventanitas a
      // menos de 25 dB del pico; cobertura = qué parte de la ventana suena.
      const umbralActivo = Math.max(dbDe(picoRms) - 25, -70);
      const activas = rmsVentanas.filter((valor) => dbDe(valor) > umbralActivo);
      // EN SU BANDA (2026-11-16, informativo): la potencia por banda solo en las ventanitas en que suena. Un solista en otra
      // zona que el muro se oye con menos energía total (la guitarra de rock, −20 dB bajo la mezcla y audible).
      const indicesActivos = rmsVentanas.map((valor, indice) => (dbDe(valor) > umbralActivo ? indice : -1)).filter((indice) => indice >= 0);
      const bandasDb = BANDAS_HZ.map((_, banda) => {
        const potencias = indicesActivos.map((indice) => bandasPorVentana[indice] && bandasPorVentana[indice][banda]).filter((valor) => valor > 0);
        return potencias.length ? +(10 * Math.log10(potencias.reduce((a, v) => a + v, 0) / potencias.length)).toFixed(1) : null;
      });
      const rmsActivo = activas.length ? Math.sqrt(activas.reduce((a, v) => a + v * v, 0) / activas.length) : 0;
      return { db: +dbDe(mean).toFixed(1), peakDb: +dbDe(picoRms).toFixed(1), centroidHz: centroidN ? Math.round(centroidSum / centroidN) : 0,
        dbActivo: +dbDe(rmsActivo).toFixed(1), cobertura: +(activas.length / Math.max(1, rmsVentanas.length)).toFixed(2), bandasDb };
    }

    // Notas vivas: los clips gestionados guardan el MIDI aparte (midiClipId →
    // getMidiClip), no en clip.notes (misma lectura que dramaturgy-audit).
    const notasVivasDe = (trackId) => (window.arrangementState?.clips || [])
      .filter((c) => c && c.trackId === trackId && !c.muted)
      .reduce((n, c) => {
        const mc = c.midiClipId && typeof window.getMidiClip === 'function' ? window.getMidiClip(c.midiClipId) : null;
        return n + ((mc && Array.isArray(mc.notes)) ? mc.notes.length : 0);
      }, 0);

    const drumLike = /(kick|snare|hihat|clap|perc|tom|cymbal|crash|ride|808|drum)/;
    const canales = Object.keys(state.channels || {});
    const melodicas = canales.filter((id) => !drumLike.test(id) && !/(theremin|sawblade)/.test(id));
    const drums = canales.filter((id) => drumLike.test(id));

    const originales = {};
    for (const id of canales) originales[id] = Boolean(state.channels[id].muted);
    // EL FLAG NO CORTA EL AUDIO (2026-08-16). `state.channels[id].muted = true` solo impide
    // DISPAROS NUEVOS; la señal del canal sigue pasando. El mute que de verdad silencia es
    // `window.setChannelMute`, que es lo que llama la UI cuando el usuario pulsa mute (ver
    // src/subsystems/arrangement/track-controls.js). Sin esta llamada, cada "solo" de esta
    // sonda incluía a las demás pistas y el suelo salía inflado — el mismo artefacto que la
    // cabecera de este fichero ya sospechaba ("hay fuentes que el solo del canal no captura",
    // "el bass de techno midió centroide 6013 Hz y un sub no tiene eso"). Medido aparte con
    // eval:fondomudo: con todo muteado, el flag deja -35,2 dB oscilando ONCE dB; con
    // setChannelMute baja a -43,5 dB y se queda estable.
    const setMuted = (id, v) => {
      if (state.channels[id]) state.channels[id].muted = v;
      try { if (typeof window.setChannelMute === 'function') window.setChannelMute(id, v); } catch (e) { /* noop */ }
    };
    const muteAll = () => canales.forEach((id) => setMuted(id, true));
    const restore = () => canales.forEach((id) => setMuted(id, originales[id]));
    // CAPAS FUERA DEL MIXER, FUERA DE LA MEDIDA (2026-08-07). La percusión étnica
    // (latina/árabe/celta), las camas (rumble industrial) y la atmósfera van por capas
    // que channel.muted NO gobierna → se COLABAN en todos los solos y en salsa el
    // SUELO subía a −35 dB: cinco pistas reales salían "MUDA" por estar a 2 dB de un
    // suelo inflado (artefacto documentado en la cabecera). Durante la medición se
    // apagan por sus knobs y se restauran al salir. La medida pierde esas capas del
    // contexto (aviso honesto), pero gana un suelo real (~−60) contra el que los
    // veredictos de canal significan algo.
    const KNOBS_CAPAS = ['LATIN_PERCUSSION_ENABLED', 'ARABIC_PERCUSSION_ENABLED', 'ARABIC_FRAMEDRUM_ENABLED',
      'ARABIC_ZILLS_ENABLED', 'CELTIC_PERCUSSION_ENABLED', 'ATMOSPHERE_ENABLED', 'PSYCHOACTIVE_ENABLED',
      'INDUSTRIAL_RUMBLE_BED_ENABLED', 'DRONE_DE_TRANCE'];   // + el drone y el Shepard de trance (11-03), que van al bus de música
    const knobsPrevios = {};
    for (const k of KNOBS_CAPAS) { knobsPrevios[k] = window[k]; window[k] = false; }
    const restaurarCapas = () => { for (const k of KNOBS_CAPAS) window[k] = knobsPrevios[k]; };

    // Espera ADAPTATIVA a que mueran las colas de reverb/delay: 1.5s fijos
    // inflaban el suelo en géneros húmedos (synthwave/edm: colas del mix
    // completo a −13..−18 dB durante segundos) → todos los veredictos MUDA
    // salían falsos. No se mide hasta bajar del umbral (o tope de 10s).
    async function esperarColas(umbralDb, maxMs) {
      const fin = performance.now() + maxMs;
      while (performance.now() < fin) {
        const m = await medir(0.25);
        if (m.db < umbralDb) return;
        await wait(300);
      }
    }

    // LA CARA QUE SONÓ (2026-11-16): el barrido compara noches y la cara del balance cambia entre ellas (rock blues-rock un
    // día y powerpop otro): sin ella, «empeora» podía ser solo otra canción.
    const recetaViva = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const out = { genre, seccionMacro: String(state.autoComposerMacroPhase || ''), cara: (recetaViva && recetaViva.name) || null, tracks: {} };
    // FUERA DE LA CANCIÓN (2026-12-19, reggae:lovers): los solos van en serie mientras la canción avanza y la ÚLTIMA pista
    // (chords) se midió en la fase «final», con la canción acabada: −120 dB exactos, la batería medida justo después también a
    // −120, y el veredicto acusaba «MUDA» a un rhodes que sonaba. Cada medida anota si cayó fuera de la canción medida (fase de
    // final, u otra canción del AutoDJ); el veredicto lo dice en vez de juzgar silencio que es del reloj, no de la pista.
    const cancionMedida = Number(state.autoComposerSongCounter) || 0;
    const fueraDeLaCancion = () => (Number(state.autoComposerSongCounter) || 0) !== cancionMedida
      || /^(final|outro|fin|ending|coda)$/.test(String(state.autoComposerMacroPhase || '').toLowerCase());
    const medidaDeLaMezcla = await medir(measureS, 'master');
    out.referencia = medidaDeLaMezcla.db;
    out.bandasMezclaDb = medidaDeLaMezcla.bandasDb;
    // Separación de una pista en SU banda: la banda donde mejor queda frente a la mezcla (dB pista − dB mezcla).
    const separacionEnSuBanda = (bandasPista) => {
      let mejor = null; let banda = null;
      (bandasPista || []).forEach((valor, indice) => {
        const mezcla = (out.bandasMezclaDb || [])[indice];
        if (Number.isFinite(valor) && Number.isFinite(mezcla) && (mejor === null || valor - mezcla > mejor)) { mejor = valor - mezcla; banda = indice; }
      });
      return mejor === null ? {} : { separacionEnSuBandaDb: +mejor.toFixed(1), bandaFuerteHz: [125, 250, 500, 1000, 2000, 4000, 8000][banda] };
    };
    out.porBus = Boolean(porBus);
    muteAll(); await esperarColas(-50, 10000);
    // ¿QUIÉN suena con TODO muteado? El anillo de voces durante la ventana del suelo
    // delata a las fuentes fuera de gobierno (2026-08-07, suelo de salsa −35 con
    // centroide ~6 kHz en TODOS los solos — banda ancha común = una fuente compartida).
    // RESULTADO (2026-08-07): en salsa el anillo sale VACÍO con el suelo en −36 → la
    // fuga es CONTINUA, no de voces disparadas. Ni las capas étnicas (knobs abajo) ni
    // one-shots. Sospechosos siguientes: ruido sostenido de algún nodo (noise de un
    // preset con gate abierto, textura/aire, cola de delay realimentada). Pendiente:
    // huella espectral del suelo. Mientras tanto los veredictos de salsa/soul cerca
    // del suelo NO son fiables (ya avisa la cabecera).
    try { if (Array.isArray(window.__sampleTriggerLog)) window.__sampleTriggerLog.length = 0; } catch (_e) { /* nada */ }
    out.suelo = (await medir(measureS)).db;
    try {
      const filtrados = {};
      for (const h of (window.__sampleTriggerLog || [])) {
        const k = (h.track || '?') + '→' + String(h.bank || '?').slice(0, 24);
        filtrados[k] = (filtrados[k] || 0) + 1;
      }
      out.fugasEnSuelo = filtrados;
    } catch (_e) { /* diagnóstico */ }
    // SUELO CONTAMINADO → reintento (visto en techno: suelo −13.6 con la mezcla
    // a −11.9 = las colas no murieron en el tope de 10s, y TODOS los veredictos
    // del género salen basura — falsas MUDA con el bajo a −10 dB). Se espera
    // más y se re-mide quedándonos con el mínimo. Si aun así el "suelo" queda
    // a menos de 8 dB de la mezcla, se marca: eso ya no es cola, es una fuente
    // sonando FUERA del gobierno del mixer (channel.muted no la calla).
    if (out.suelo > out.referencia - 8) {
      await esperarColas(-50, 15000);
      out.suelo = Math.min(out.suelo, (await medir(measureS)).db);
      if (out.suelo > out.referencia - 8) out.sueloContaminado = true;
    }

    for (const id of melodicas) {
      muteAll();
      await esperarColas(Math.max(out.suelo + 8, -50), 6000);  // colas del solo anterior
      setMuted(id, false);
      await wait(400);
      let m = await medir(measureS);
      const faseAlMedir = String(state.autoComposerMacroPhase || '');
      let fueraAlMedir = fueraDeLaCancion();
      // LA VOZ QUE TOCA A RATOS (2026-11-15): si una pista con notas no suena NADA en la ventana, en 4 s no se sabe si está
      // muda o si calla en ese tramo. Se vuelve a medir con una ventana tres veces más larga antes de juzgarla.
      let ventanaAmpliada = false;
      if (Number.isFinite(out.suelo) && m.peakDb <= out.suelo + 12 && notasVivasDe(id) > 0) {
        const larga = await medir(measureS * 3);
        if (larga.peakDb > m.peakDb) m = larga;
        ventanaAmpliada = true;
        fueraAlMedir = fueraAlMedir || fueraDeLaCancion();
      }
      out.tracks[id] = {
        db: m.db, peakDb: m.peakDb, centroidHz: m.centroidHz, dbActivo: m.dbActivo, cobertura: m.cobertura, ventanaAmpliada,
        faseAlMedir, fueraDeCancion: fueraAlMedir,
        ...separacionEnSuBanda(m.bandasDb),
        notas: notasVivasDe(id),
        instrument: state.channels[id].instrument || null,
        volume: +(Number(state.channels[id].volume) || 0).toFixed(2),
        // Silencio INTENCIONAL (dramaturgia): el contrato de audibilidad no debe
        // acusar a una capa que el plan de sección veta a propósito.
        vetadaPorPlan: (typeof window.sectionLayerPlanSaysRest === 'function')
          ? window.sectionLayerPlanSaysRest(state.autoComposerGenre, state.autoComposerMacroPhase, id.toLowerCase())
          : false,
        // SELLO DE SILENCIO INTENCIONAL (2026-08-14): el plan de capas no es el único que
        // calla una pista a propósito — el ARCO ÉTNICO (celtic/gypsyswing/indian/medieval/
        // world/classical/orchestral/asiandub/nativeamerican), la textura por sección de
        // balkan/flamenco/arabic y el director musical también, y todos lo SELLAN en el
        // canal (__silencioIntencional). Sin leerlo, esta sonda acusaba de ENTERRADA a
        // capas que la dramaturgia acababa de bajar: medido en el barrido del catálogo,
        // world/medieval/gypsyswing salían con déficits de −25 a −29 dB que eran su propio
        // arco haciendo su trabajo. La medición debe distinguir "no suena" de "no toca".
        silencioIntencional: state.channels[id].__silencioIntencional || null,
        // EL PAPEL QUE DA EL DIRECTOR EN ESTA FASE (2026-10-08). La tabla de roles de la mezcla dice
        // "lead = protagonista" siempre, pero el director reparte papeles POR FASE: en el groove de
        // trance el protagonista es el arp y el lead 'responde 0,5' (la melodía se revela en el valle
        // y llega en el drop, decisión del 09-24). Sin esto el barrido nocturno acusaba de "voz
        // principal enterrada" a una voz que la partitura contiene a propósito (atribuido con
        // probe:traza --escritores). Se lee en el momento del solo: la fase puede cambiar entre pistas.
        ...(() => {
          const director = window.DirectorMusical;
          if (!director || typeof director.papelDe !== 'function') return {};
          const fase = state.autoComposerMacroPhase;
          const papel = director.papelDe(state.autoComposerGenre, fase, id);
          if (!papel) return {};
          const volumenDelDirector = typeof director.volObjetivo === 'function' ? director.volObjetivo(state.autoComposerGenre, fase, id) : null;
          return { papelDirector: String(papel), volDirector: Number.isFinite(volumenDelDirector) ? volumenDelDirector : null, faseDelSolo: String(fase || '') };
        })(),
        // FUERA DE BLUEPRINT (2026-07-11, falso SIN-NOTAS de reggae/guitar_lead):
        // el canal existe SIEMPRE (lista global de tracks), pero si el blueprint
        // del género no lo incluye, su vacío es del PLAN, no un género roto.
        enBlueprint: (() => {
          try {
            const bp = [
              ...(typeof window.getAutoDjFoundationTrackBlueprints === 'function' ? window.getAutoDjFoundationTrackBlueprints(state.autoComposerGenre) : []),
              ...(typeof window.getAutoDjComposerTrackBlueprints === 'function' ? window.getAutoDjComposerTrackBlueprints(state.autoComposerGenre) : []),
            ];
            return bp.some((e) => String(e && e.id || '').toLowerCase() === id.toLowerCase());
          } catch (e) { return true; }
        })(),
        // NOTAS EN LA VENTANA medida (2026-07-09, lección urbanos): 'notas' cuenta
        // TODA la canción (el hook del peak incluido) → una capa con dramaturgia
        // de fase daba "MUDA con material" midiendo su fase de descanso. Si los
        // clips bajo el playhead están vacíos, el silencio es del PLAN, no un bug.
        notasVentana: (() => {
          const STEPS = window.STEPS || 16;
          const barActual = Math.floor((Number(state.playbackStepCounter) || 0) / STEPS);
          let enVentana = 0;
          for (const clip of (window.arrangementState?.clips || [])) {
            if (!clip || !clip.__autoDjManaged || String(clip.trackId) !== id) continue;
            const ini = Number(clip.startBar) || 0;
            const fin = ini + Math.max(1, Number(clip.durationBars) || 1);
            if (ini <= barActual + 2 && fin >= barActual) {
              enVentana += (window.getMidiClip?.(clip.midiClipId)?.notes?.length || 0);
            }
          }
          return enVentana;
        })(),
      };
    }
    muteAll();
    await esperarColas(Math.max(out.suelo + 8, -50), 6000);
    drums.forEach((id) => setMuted(id, false));
    await wait(400);
    const md = await medir(measureS, porBus ? 'bateria' : 'master');
    out.tracks['(drums)'] = { db: md.db, centroidHz: md.centroidHz, notas: null, instrument: 'grupo', volume: null,
      faseAlMedir: String(state.autoComposerMacroPhase || ''), fueraDeCancion: fueraDeLaCancion() };

    // SEGUNDA OPINIÓN para candidatas a MUDA: el pase por género dura ~2 min
    // y la canción avanza mientras tanto (outro, hueco entre canciones del
    // AutoDJ) — una sola ventana desafortunada acusaba en falso (celtic/pad:
    // −29 dB con la canción apagándose entera — drums a −31, centroides de
    // retumbe — y −15 dB en corridas vecinas). Se re-mide en OTRO momento y
    // se queda lo mejor de ambas: fantasma real = mudo en las dos ventanas.
    // (Umbrales espejo de esMuda(): suelo+6 RMS / suelo+12 pico.)
    for (const id of melodicas) {
      const primeraMedida = out.tracks[id];
      if (!primeraMedida || (primeraMedida.notas || 0) === 0) continue;
      const pareceMuda = primeraMedida.db <= out.suelo + 6
        && (primeraMedida.peakDb == null || primeraMedida.peakDb <= out.suelo + 12);
      if (!pareceMuda) continue;
      muteAll();
      await esperarColas(Math.max(out.suelo + 8, -50), 6000);
      setMuted(id, false);
      await wait(400);
      const segundaMedida = await medir(measureS);
      primeraMedida.remedida = true;
      // Fuera de la canción solo si LAS DOS ventanas lo estaban: muda en una ventana dentro de la canción sigue siendo muda.
      primeraMedida.fueraDeCancion = primeraMedida.fueraDeCancion === true && fueraDeLaCancion();
      if (segundaMedida.db > primeraMedida.db) {
        primeraMedida.db = segundaMedida.db;
        primeraMedida.peakDb = segundaMedida.peakDb;
        primeraMedida.centroidHz = segundaMedida.centroidHz;
        primeraMedida.notas = Math.max(primeraMedida.notas, notasVivasDe(id));
      }
    }
    restaurarCapas(); restore();
    return out;
  }, { genre, settleS, measureS });
}

// MUDA de verdad = ni el RMS ni los PICOS asoman sobre el suelo. El RMS solo
// castiga a las capas RALAS Y SUAVES por su ciclo de trabajo (lofi/keys tras el
// rescate del plan: RMS −37 con suelo −41 pero picos a −27 = notas que se OYEN
// asomar 14 dB sobre el hiss de vinilo). peakDb se calculaba justo para esto
// (ver medir()) y el veredicto no lo usaba. Umbral de pico: suelo+12 (el keys
// fantasma pre-fix daba +8.6 → MUDA; el audible post-fix +13.7 → pasa).
function esMuda(track, sueloDb) {
  if (track.db > sueloDb + 6) return false;
  return track.peakDb == null || track.peakDb <= sueloDb + 12;
}

// VARA POR FAMILIA (2026-07-12): los géneros atmosféricos y de intro larga se
// medían con la vara de "música de beat" → falsos rojos sistemáticos (auditoría
// externa: arabic "casi todo mudo" = taqsim; ambient/ingravidez "contaminados"
// = su colchón LEGÍTIMO fuera del mixer; sueno "bajo mudo" = diseño).
//  - sinBajo: el bajo calla POR DISEÑO (mismo set que bass-audit + SIN_BAJO_POR_DISENO)
//  - colchon: atmósfera/psicoactiva/dron fuera del mixer SON el género → suelo
//    alto esperado, se anota como diseño (no "contaminado") y strict no lo castiga
//  - phaseWait: segundos extra de espera a fase de cuerpo (taqsim árabe, intros
//    ambientales lentas) cuando el CLI no pasa --phasewait
const PERFIL_GENERO = {
  ambient:    { sinBajo: true, colchon: true, phaseWait: 120 },
  newage:     { sinBajo: true, colchon: true, phaseWait: 120 },
  chillout:   { sinBajo: true, colchon: true, phaseWait: 110 },
  ingravidez: { sinBajo: true, colchon: true, phaseWait: 150 },
  sueno:      { sinBajo: true, colchon: true, phaseWait: 150 },
  orbita:     { colchon: true, phaseWait: 150 },   // órbita SÍ lleva bajo y kick
  cinematic:  { sinBajo: true, phaseWait: 120 },
  lofi:       { phaseWait: 100 },
  arabic:     { phaseWait: 140 },   // taqsim: intro rubato larga (medido 07-12)
  world:      { phaseWait: 120 },
  indian:     { phaseWait: 120 },
  nativeamerican: { phaseWait: 120 },
};
// BAJO POR WORKLET: en los géneros con perfil EDM el bajo se dispara con
// triggerDrumViaWorklet("subbass"/"wobble") y sale por drumsBus, NO por channels.bass.
// El método de este validador es "mutear todo menos una pista y medir", así que ese bajo
// NO SE CAPTURA y salía como ENTERRADA o MUDA falsa — medido: drill a −58 dB con 61
// notas, cuando su 808 en el sub es exactamente lo idiomático del género.
// Lista = EDM_GENRE_PROFILES + alias de src/autodj/edm-engine.js.
const BAJO_POR_WORKLET = new Set(['house', 'deephouse', 'techhouse', 'techno', 'trance', 'goa',
  'psytrance', 'breakbeat', 'dark', 'industrial', 'hardtechno', 'minimal', 'gabber', 'acid',
  'dubstep', 'dnb', 'drumandbass', 'jungle', 'trap', 'drill', 'hiphop', 'reggaeton',
  'hardcore', 'edm', 'synthwave']);

const perfilDe = (genre) => PERFIL_GENERO[String(genre || '').toLowerCase()] || {};

// TABLA OBJETIVO DE MEZCLA (src/config/mix-target-table.js): la vara de medir es la
// MISMA fuente que usa el motor — se carga vía vm con un window de mentira, nada de
// duplicar números aquí (la duplicación es como nacen las tablas que divergen).
const vm = require('vm');
function cargarTablaObjetivo() {
  try {
    const sandbox = { console: { log: () => {} } };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    for (const rel of ['src/config/genre-taxonomy.js', 'src/config/mix-target-table.js']) {
      vm.runInContext(fs.readFileSync(path.join(repo, rel), 'utf8'), sandbox);
    }
    return sandbox;
  } catch (e) {
    console.error(`  (tabla objetivo no cargada: ${e.message} — sin columna desv.)`);
    return null;
  }
}
const tablaObjetivo = cargarTablaObjetivo();

// Desviación contra el objetivo del rol: qué tan lejos quedó la pista de donde su
// género DECLARA que debe estar (dB relativos a la referencia). Solo tiene sentido
// con notas sonando y una referencia de percusión de verdad.
function desviacionObjetivo(genre, trackId, track, drumsDb, refTipo) {
  if (!tablaObjetivo || typeof tablaObjetivo.getMixRoleForTrack !== 'function') return null;
  if (!Number.isFinite(Number(track.db)) || (track.notas || 0) === 0) return null;
  const rol = tablaObjetivo.getMixRoleForTrack(trackId, genre);
  if (rol === 'percusion') return { rol, desv: null };
  const objetivo = tablaObjetivo.getMixTargetDb(genre, rol);
  const desv = (Number(track.db) - drumsDb) - objetivo;
  return { rol, objetivo, desv, refFiable: refTipo === 'drums' };
}

function veredictoDe(track, drumsDb, sueloDb, contexto) {
  const { trackId = '', perfil = {} } = contexto || {};
  if (track.instrument === 'grupo') return '·';
  const esPistaDeBajo = /^(bass|sub|808|bass_synth|reese)/.test(String(trackId).toLowerCase());
  if ((track.notas || 0) === 0) {
    if (perfil.sinBajo && esPistaDeBajo) return 'sin-bajo (diseño)';
    return track.enBlueprint === false ? 'no-en-blueprint (plan)' : 'SIN-NOTAS';
  }
  // Silencio del PLAN (2026-07-09): hay material en la canción pero los clips
  // bajo la ventana medida están vacíos → dramaturgia (hook-only), no bug.
  if (track.notasVentana === 0) return 'EN-PAUSA(plan)';
  // SELLADA por la dramaturgia (2026-08-14): el arco étnico / la textura de sección de
  // balkan-flamenco-arabic / el director musical bajan capas A PROPÓSITO y lo sellan en el
  // canal. Acusarlas de ENTERRADA es acusar a la intención — el mismo error que el veto de
  // plan ya evitaba para el otro gobernador.
  if (track.silencioIntencional) return `EN-PAUSA(${track.silencioIntencional})`;
  // No inventar un veredicto que el método no puede sostener: si el bajo de este género
  // sale por el worklet, esta medición no lo oye y cualquier juicio sería falso.
  if (esPistaDeBajo && contexto.bajoPorWorklet) return 'bass-worklet (no medible aquí)';
  // Medida con la canción acabada (o ya en la siguiente): su silencio es del reloj de la vara, no de la pista. Solo cubre los
  // veredictos de «no se oye»; si suena fuerte en el final, ese juicio sigue valiendo.
  const nivelMedido = Number.isFinite(track.dbActivo) ? track.dbActivo : track.db;
  if (track.fueraDeCancion === true && (esMuda(track, sueloDb) || nivelMedido < drumsDb - 12)) return 'FUERA-DE-CANCIÓN';
  if (esMuda(track, sueloDb)) {
    return (perfil.sinBajo && esPistaDeBajo) ? 'sin-bajo (diseño)' : 'MUDA';
  }
  // TOCA POCO, NO CALLA (2026-11-15): suena en menos del 10 % de la ventana pero sus picos se oyen → no es un fallo de
  // mezcla. El juicio de nivel, con el nivel MIENTRAS SUENA (la media castiga a la voz que va y viene).
  if (Number.isFinite(track.cobertura) && track.cobertura < 0.1 && track.peakDb > sueloDb + 12) return 'EN-PAUSA(toca poco)';
  const nivel = Number.isFinite(track.dbActivo) ? track.dbActivo : track.db;
  if (nivel > drumsDb + 3) return 'ATRONA';
  if (nivel < drumsDb - 12) return 'ENTERRADA';
  return 'ok';
}

// Referencia efectiva (2026-07-09): en géneros sin percusión real (clásica:
// drums ≈ suelo) el relativo-a-drums declaraba ATRONA a toda la orquesta.
// Si la percusión es inaudible, la referencia pasa a la MEDIANA de las pistas.
// Cuánto puede estar la percusión por debajo de la MEDIANA de las demás pistas
// antes de dejar de servir como vara. Ver el comentario de abajo.
const PERCUSION_HUNDIDA_DB = 8;

function referenciaEfectiva(tracks, drumsDb, sueloDb) {
  const niveles = Object.entries(tracks)
    .filter(([id, t]) => id !== '(drums)' && (t.notas || 0) > 0)
    .map(([, t]) => t.db)
    .sort((a, b) => a - b);
  const mediana = niveles.length ? niveles[Math.floor(niveles.length / 2)] : null;

  // La percusión sirve de vara solo si (a) está sobre el suelo Y (b) no está
  // HUNDIDA respecto a sus compañeras. Antes solo se comprobaba (a), y ese hueco
  // producía el peor artefacto de esta sonda (medido 2026-08-26): en orchestral
  // la percusión iba a −50,6 dB —14,3 por debajo de la mediana de las pistas—
  // porque el arco de sección solo la deja entrar en lift/climax (34 % de la
  // canción, y es DISEÑO: los timbales son capa dramática). Como estaba por
  // encima del suelo, pasaba el filtro y se usaba de referencia → TODAS las
  // desviaciones del género salían infladas ~28 dB y la orquesta entera se
  // declaraba "ATRONA". Es la trampa que ya describe la cabecera de este archivo
  // ("relativo-a-drums declaraba ATRONA a toda la orquesta"), pero por la otra
  // puerta: no por drums≈suelo, sino por drums muy por debajo de sus iguales.
  const sobreElSuelo = drumsDb > sueloDb + 8;
  const hundidaFrenteASusIguales = mediana !== null && drumsDb < mediana - PERCUSION_HUNDIDA_DB;
  if (sobreElSuelo && !hundidaFrenteASusIguales) return { db: drumsDb, tipo: 'drums' };

  if (mediana === null) return { db: drumsDb, tipo: 'drums' };
  return {
    db: mediana,
    tipo: hundidaFrenteASusIguales
      ? `mediana(percusión hundida ${(drumsDb - mediana).toFixed(1)} dB)`
      : 'mediana(sin percusión)',
  };
}

// Los veredictos se prueban sin Chrome (scripts/eval/track-balance.test.js): exportados, y el barrido solo corre como script.
module.exports = { veredictoDe, esMuda };

if (require.main === module) (async () => {
  const server = await startServer();
  const port = server.address().port;
  const resultados = [];
  try {
    console.log(`BALANCE POR PISTA — ${GENRES.length} géneros (settle=${SETTLE_S}s, ${MEASURE_S}s/pista)\n`);
    for (const genre of GENRES) {
      // NAVEGADOR fresco POR GÉNERO (2026-07-08): con browser compartido, el
      // audio de la página anterior SANGRABA en el suelo de la siguiente
      // (medido: trap suelo −18 encadenado vs −61 en solitario) → falsas
      // violaciones del contrato. El coste (~1s/género) compra suelos fiables.
      const browser = await puppeteer.launch({
        executablePath: CHROME,
        headless: 'new',
        protocolTimeout: 0,
        args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
      });
      const page = await browser.newPage();
      page.on('pageerror', () => {});
      if (SEMILLA) {
        await page.evaluateOnNewDocument((sem) => {
          let estado = sem >>> 0;
          Math.random = function mulberry32() {
            estado = (estado + 0x6D2B79F5) >>> 0;
            let t = estado;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
        }, SEMILLA);
      }
      try {
        await page.evaluateOnNewDocument((knobs) => { Object.assign(window, knobs); }, KNOBS);
        await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'networkidle2', timeout: 45000 });
        await new Promise((r) => setTimeout(r, 3500));
        if (ALMA) {
          await page.evaluate((alma, cantidad) => {
            const rerollOriginal = window.rerollAutoComposerSongVariation;
            if (typeof rerollOriginal !== 'function') return;
            window.rerollAutoComposerSongVariation = function (...resto) {
              const estado = window.state;
              estado.autoComposerSecondaryGenre = alma;
              estado.autoComposerGenreBlend = cantidad;
              try { window.RepartoDePapeles?.contenerElCentro?.(cantidad); } catch (e) { void e; }
              try { window.applyBlendedGenreSettings?.(); } catch (e) { void e; }
              return rerollOriginal.apply(this, resto);
            };
          }, ALMA, CANTIDAD_DE_MEZCLA);
        }
        if (CARA) {
          await page.evaluate((cara) => {
            const rerollConCara = window.rerollAutoComposerSongVariation;
            if (typeof rerollConCara !== 'function') return;
            window.rerollAutoComposerSongVariation = function (...resto) {
              window.forceSongRecipe?.(cara);
              return rerollConCara.apply(this, resto);
            };
          }, CARA);
        }
        if (ANY_PHASE) await page.evaluate(() => { window.__BALANCE_ANY_PHASE = true; });
        if (POR_BUS) await page.evaluate(() => { window.__BALANCE_POR_BUS = true; });
        // phasewait: manda el CLI; si no, el perfil del género (taqsim/atmosféricos).
        const phaseWaitEfectivo = PHASE_WAIT_S > 0 ? PHASE_WAIT_S : (Number(perfilDe(genre).phaseWait) || 0);
        if (phaseWaitEfectivo > 0) await page.evaluate((s) => { window.__BALANCE_PHASE_WAIT_S = s; }, phaseWaitEfectivo);
        const r = await medirGenero(page, genre, SETTLE_S, MEASURE_S);
        if (r.error) { console.error(`  ✗ ${genre}: ${r.error}`); continue; }
        if (CARA) {
          r.caraPedida = CARA;
          // forceSongRecipe casa por `name` o por `subgenre`: vale cualquiera de los dos.
          const receta = await page.evaluate(() => { const r = (window.state || {}).autoComposerSongRecipe || {}; return { name: String(r.name || ''), subgenre: String(r.subgenre || '') }; });
          r.caraMedida = receta.name || receta.subgenre;
          const pedida = CARA.toLowerCase();
          if (receta.name.toLowerCase() !== pedida && receta.subgenre.toLowerCase() !== pedida) console.error(`  ⚠ ${genre}: pedida la cara ${CARA} y sonó «${r.caraMedida}»`);
        }
        resultados.push(r);
        const drumsDbCrudo = r.tracks['(drums)'] ? r.tracks['(drums)'].db : -120;
        const refEf = referenciaEfectiva(r.tracks, drumsDbCrudo, r.suelo);
        const drumsDb = refEf.db;
        // Al JSON: el calibrador debe saber si la referencia fue la batería de verdad
        // o la mediana (géneros sin percusión) — contra mediana, la desviación es
        // orientativa y NO debe alimentar correcciones automáticas.
        r.referenciaTipo = refEf.tipo;
        if (refEf.tipo !== 'drums') console.log(`  (referencia = ${refEf.tipo}: ${refEf.db} dB)`);
        // Suelo alto en géneros de COLCHÓN (ambient-familia): la atmósfera/psico/
        // dron fuera del mixer SON el género — es diseño, no contaminación.
        const perfilGenero = perfilDe(genre);
        if (r.sueloContaminado && perfilGenero.colchon) {
          r.sueloContaminado = false;
          r.sueloColchonDiseno = true;
        }
        console.log(`${genre}  [sección=${r.seccionMacro || '?'}]  referencia=${r.referencia}dB  suelo=${r.suelo}dB${r.sueloContaminado ? '  ⚠ SUELO CONTAMINADO (veredictos no fiables)' : ''}${r.sueloColchonDiseno ? '  (suelo=colchón ambiental, diseño)' : ''}`);
        const medidasFuera = Object.entries(r.tracks).filter(([, t]) => t.fueraDeCancion === true).map(([id, t]) => `${id}(${t.faseAlMedir || '?'})`);
        if (medidasFuera.length) {
          console.log(`  ⚠ medidas con la canción acabada o en otra canción: ${medidasFuera.join(' · ')} — su silencio no juzga a la pista;`
            + ` si es la batería, la desviación contra objetivo de todas tampoco. Repite con --measure más corto.`);
        }
        if (r.fugasEnSuelo && Object.keys(r.fugasEnSuelo).length) {
          console.log('  fugas con TODO muteado: ' + Object.entries(r.fugasEnSuelo).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v2]) => `${k}×${v2}`).join(' · '));
        }
        console.log('  pista           dB(solo)   pico  notas  centroide  rol           desv(obj)  instrument           veredicto');
        for (const [id, t] of Object.entries(r.tracks).sort((a, b) => b[1].db - a[1].db)) {
          const v = veredictoDe(t, drumsDb, r.suelo, { trackId: id, perfil: perfilGenero,
            bajoPorWorklet: BAJO_POR_WORKLET.has(String(genre || '').toLowerCase()) });
          t.veredicto = v;   // al JSON (2026-10-07): el barrido nocturno lo ordena sin re-parsear la consola
          const obj = (t.instrument === 'grupo' || /^bass-worklet/.test(v) || v === 'FUERA-DE-CANCIÓN')
            ? null : desviacionObjetivo(genre, id, t, drumsDb, refEf.tipo);
          if (obj) {
            // Al JSON también: es el dato que alimenta el flujo de calibración
            // (MIX_CONVERGE_DB) sin re-parsear la salida de consola.
            t.rol = obj.rol;
            if (obj.desv != null) { t.objetivoDb = obj.objetivo; t.desvObjetivoDb = Math.round(obj.desv * 10) / 10; }
          }
          const desvTexto = (obj && obj.desv != null)
            ? `${obj.desv >= 0 ? '+' : ''}${obj.desv.toFixed(1)}${obj.refFiable ? '' : '*'}`
            : '·';
          console.log(`  ${id.padEnd(16)}${String(t.db).padStart(7)}${String(t.peakDb == null ? '·' : t.peakDb).padStart(7)}  ${String(t.notas == null ? '·' : t.notas).padStart(5)}  ${String(t.centroidHz + 'Hz').padStart(8)}  ${String(obj ? obj.rol : '·').padEnd(13)}${desvTexto.padStart(9)}  ${String(t.instrument).padEnd(20)} ${v}${t.remedida ? ' (2ª opinión)' : ''}`);
        }
        if (tablaObjetivo && refEf.tipo !== 'drums') {
          console.log('  (* desv. contra referencia de mediana, no percusión — orientativa)');
        }
        console.log('');
      } catch (err) {
        console.error(`  ✗ ${genre}: ${err && err.message}`);
      } finally {
        await page.close().catch(() => {});
        await browser.close().catch(() => {});
      }
    }
  } finally {
    server.close();
  }
  if (!resultados.length) { console.error('Sin datos.'); process.exit(1); }
  // --strict = GUARDRAIL de audibilidad (norte arquitectónico, paso 2): el
  // contrato "si una pista tiene notas y volumen, debe producir RMS sobre el
  // suelo" se vuelve ejecutable. Falla (exit 1) ante cualquier MUDA no
  // justificada (con notas, volumen >0.3 y sin veto del plan de sección).
  if (process.argv.includes('--strict')) {
    const violaciones = [];
    for (const r of resultados) {
      // Con el suelo contaminado los veredictos MUDA del género son basura:
      // se reporta la anomalía real (fuente fuera del mixer) en vez de acusar
      // en falso a las pistas.
      if (r.sueloContaminado) {
        violaciones.push(`${r.genre}: SUELO CONTAMINADO (${r.suelo} dB con la mezcla a ${r.referencia} dB y todo muteado — hay una fuente fuera del gobierno del mixer)`);
        continue;
      }
      const perfilStrict = perfilDe(r.genre);
      for (const [tid, tr] of Object.entries(r.tracks)) {
        if (tr.instrument === 'grupo') continue;
        // bajo callado por diseño (ambient-familia): no es violación del contrato
        if (perfilStrict.sinBajo && /^(bass|sub|808|bass_synth|reese)/.test(String(tid).toLowerCase())) continue;
        if (esMuda(tr, r.suelo) && (tr.notas || 0) > 0 && Number(tr.volume) > 0.3 && !tr.vetadaPorPlan && tr.fueraDeCancion !== true) {
          violaciones.push(`${r.genre}/${tid}: ${tr.notas} notas, vol ${tr.volume}, RMS ${tr.db} dB / pico ${tr.peakDb} dB (suelo ${r.suelo})`);
        }
      }
    }
    if (violaciones.length) {
      console.error(`\n✗ CONTRATO DE AUDIBILIDAD ROTO — ${violaciones.length} pista(s) con notas+volumen pero mudas:`);
      for (const v of violaciones) console.error('    ' + v);
      console.error('  Diagnóstico: resolveEffectiveTrackMix(pista) en consola, o eval:balance del género.');
      process.exitCode = 1;
    } else {
      console.log('\n✓ Contrato de audibilidad: todas las pistas con notas+volumen producen señal.');
    }
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), settle: SETTLE_S, measure: MEASURE_S, resultados }, null, 1));
  console.log(`JSON guardado en ${path.relative(repo, OUT)}`);
})();

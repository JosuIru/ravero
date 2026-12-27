#!/usr/bin/env node
/**
 * GRABAR EL DIRECTO — lo que suena de verdad en la app, no el render offline (2026-10-24)
 * ================================================================================================
 * El render offline (ficha, snapshots, ronda ciega) apaga el worklet de batería (render-ahead-probe.js:435) y oye
 * OTRO bombo que el usuario en directo: en club la medida no era la del sonido que se oía. Esto abre la app en
 * Chrome sin ventana, toca el género, engancha un grabador en ctx.destination y saca un WAV del directo, más
 * qué ruta tomó el bombo (worklet / nativo / muestra), las notas que pidió cada pista e instrumento, y el medidor.
 *
 *   node scripts/oido/grabar-directo.js --genero=techno --segundos=30 --semilla=7 --salida=/ruta/techno.wav
 *   … --knobs='{"BOMBO_DE_CLUB_NATIVO":false}'   (A/B: knobs antes de cargar)   --mute=bass,pad (dejar una fuera)   --cara=templo
 * Después: npm run oido:ficha -- techno /ruta/techno.wav. Necesita el dev-server (--url, por defecto 8123).
 * Pesada (un Chrome sonando): de noche o con el PC libre. Síntomas: «en directo no suena como en el render».
 */
'use strict';
const fs = require('fs');
const puppeteer = require('puppeteer-core');
const arg = (n, d) => { const h = process.argv.find((a) => a.startsWith(`--${n}=`)); return h ? h.slice(n.length + 3) : d; };
const GENERO = arg('genero', 'house'), SEG = Number(arg('segundos', 40)), SALIDA = arg('salida', `${GENERO}-directo.wav`);
const URL_BASE = arg('url', 'http://localhost:8123/index.html'); const KNOBS = JSON.parse(arg('knobs', '{}'));
const SEMILLA = arg('semilla', ''); const MUTE = arg('mute', '').split(',').filter(Boolean);
(async () => {
  const nav = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  const pag = await nav.newPage();
  pag.on('pageerror', (e) => console.error('pageerror', String(e).slice(0, 200)));
  await pag.evaluateOnNewDocument((knobs) => {
    Object.assign(window, knobs);
    window.__rutas = {};
    const orig = AudioNode.prototype.connect;
    window.__grab = { L: [], R: [], on: false, tapped: new Set() };
    AudioNode.prototype.connect = function (dest, ...resto) {
      const r = orig.call(this, dest, ...resto);
      try {
        if (dest instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) {
          const ctx = this.context;
          if (!ctx.__tap) {
            const sp = ctx.createScriptProcessor(4096, 2, 2);
            sp.onaudioprocess = (ev) => { if (!window.__grab.on) return;
              window.__grab.L.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
              window.__grab.R.push(new Float32Array(ev.inputBuffer.getChannelData(1))); };
            const mudo = ctx.createGain(); mudo.gain.value = 0; sp.connect(mudo); orig.call(mudo, ctx.destination);
            ctx.__tap = sp; window.__grab.sr = ctx.sampleRate;
          }
          orig.call(this, ctx.__tap);
        }
      } catch (e) {}
      return r;
    };
    const espiar = () => {
      const fo = window.triggerInstrumentOneShotAt;
      if (typeof fo === 'function' && !fo.__esp) {
        const envo = function (midi, t, d, v, o) { const pista = (o && (o.trackId || o.instrumentId)) || '?'; const k = pista + ':' + Math.round(midi);
          (window.__notas = window.__notas || {})[k] = (window.__notas[k] || 0) + 1; return fo.apply(this, arguments); };
        envo.__esp = true; window.triggerInstrumentOneShotAt = envo;
      }
      for (const nombre of ['triggerKick', 'triggerDrumViaWorklet', 'triggerBass', 'triggerRealDrumSample', 'playRealDrumSample']) {
        const f = window[nombre];
        if (typeof f === 'function' && !f.__esp) {
          const env = function (...a) { const clave = nombre + (nombre === 'triggerDrumViaWorklet' ? ':' + a[0] : ''); window.__rutas[clave] = (window.__rutas[clave] || 0) + 1; return f.apply(this, a); };
          env.__esp = true; window[nombre] = env;
        }
      }
    };
    window.__espiar = espiar;
  }, KNOBS);
  const CARA = arg('cara', '');   // --cara=templo: fija la cara (receta) con el enlace ?cara= (2026-10-25)
  const q = (SEMILLA ? `&n=${SEMILLA}` : '') + (CARA ? `&cara=${encodeURIComponent(CARA)}` : '');
  await pag.goto(`${URL_BASE}?g=${encodeURIComponent(GENERO)}${q}`, { waitUntil: 'load', timeout: 180000 });
  await new Promise((r) => setTimeout(r, 3000));
  await pag.evaluate((g) => { window.__espiar(); document.getElementById('playBtn')?.click();
    window.setAutoComposerEnabled?.(true); window.setAutoComposerGenre?.(g, { applyPreset: true }); }, GENERO);
  await new Promise((r) => setTimeout(r, 8000));   // arranque: bancos y worklets
  await pag.evaluate((mute) => { window.__espiar(); window.__rutas = {}; window.__notas = {}; for (const p of mute) window.setChannelMute?.(p, true); window.__pistas = Object.keys(state.channels || {}); window.__grab.on = true; }, MUTE);
  await new Promise((r) => setTimeout(r, SEG * 1000));
  const info = await pag.evaluate(() => { window.__grab.on = false;
    const n = window.__grab.L.reduce((s, b) => s + b.length, 0);
    return { n, sr: window.__grab.sr, rutas: window.__rutas, genero: state.autoComposerGenre, cara: (window.getActiveSongRecipe?.() || {}).name || state.autoComposerFace || state.genreFace || null,
      worklet: !!window.drumSynthWorkletReady, pistas: window.__pistas, notas: window.__notas, medidor: (()=>{try{const st=window.getMasterMeterStats?.();return {lufsCorto:st&&st.lufsCorto,objetivo:state.autoDjLufsObjetivo,trim:state.autoDjMeterTrim,master:window.masterGain&&window.masterGain.gain.value,vol:state.masterVolume};}catch(e){return String(e)}})(), instr: Object.fromEntries(Object.entries(state.channels||{}).map(([k,c])=>[k, c && (c.instrumentId||c.instrument||c.assignedInstrument||null)])) }; });
  // sacar PCM en trozos (int16)
  const trozos = [];
  for (let i = 0; ; i++) {
    const b64 = await pag.evaluate((i) => { const L = window.__grab.L, R = window.__grab.R; if (i >= L.length) return null;
      const l = L[i], r = R[i], out = new Int16Array(l.length * 2);
      for (let k = 0; k < l.length; k++) { out[2*k] = Math.max(-1, Math.min(1, l[k])) * 32767; out[2*k+1] = Math.max(-1, Math.min(1, r[k])) * 32767; }
      let s = ''; const u = new Uint8Array(out.buffer); for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode.apply(null, u.subarray(k, k + 8192));
      return btoa(s); }, i);
    if (b64 === null) break; trozos.push(Buffer.from(b64, 'base64'));
  }
  const datos = Buffer.concat(trozos); const sr = info.sr || 48000;
  const cab = Buffer.alloc(44); cab.write('RIFF', 0); cab.writeUInt32LE(36 + datos.length, 4); cab.write('WAVE', 8); cab.write('fmt ', 12);
  cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(2, 22); cab.writeUInt32LE(sr, 24); cab.writeUInt32LE(sr * 4, 28);
  cab.writeUInt16LE(4, 32); cab.writeUInt16LE(16, 34); cab.write('data', 36); cab.writeUInt32LE(datos.length, 40);
  fs.writeFileSync(SALIDA, Buffer.concat([cab, datos]));
  console.log(JSON.stringify({ ...info, salida: SALIDA, segundos: (datos.length / 4 / sr).toFixed(1) }));
  await nav.close();
})().catch((e) => { console.error(e); process.exit(1); });

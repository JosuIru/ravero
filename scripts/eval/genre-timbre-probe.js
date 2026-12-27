#!/usr/bin/env node
/**
 * SONDA DE TIMBRE POR GÉNERO — ¿el MISMO sinte suena distinto en cada género?
 * ============================================================================
 * Hasta ahora no había forma de responder a esto:
 *   · `eval:timbre` mide el DISEÑO DECLARADO (pools de presets, parámetros de cadena).
 *     Un género puede tener la ficha entera rellena y sonar idéntico a su vecino.
 *   · `eval:similarity` mide NOTAS (bpm, densidades, intervalos). Es ciega al timbre:
 *     dos géneros con el mismo patch y distintas notas le salen separados.
 *   · `probe:timbre` (instrument-timbre-probe) mide un BANCO por el motor real, nota a
 *     nota — la pregunta de al lado: si un sample suena mal en un género.
 *
 * Aquí se toca el MISMO preset sintético y la MISMA nota en cada género y se mide qué
 * sale. Es lo único que verifica de verdad la capa de carácter de síntesis
 * (src/audio/genre-synth-character.js): si dos géneros dan el mismo vector, el oyente
 * oirá el mismo sonido por mucho que las tablas digan cosas distintas.
 *
 * QUÉ MIDE (los ejes que el carácter mueve, para que la medida sea atribuible):
 *   · brillo   — centroide espectral (Hz): dónde está el centro de masa del sonido.
 *   · anchura  — dispersión espectral (Hz) alrededor del centroide. El unísono/detune
 *                ensancha los picos: es la diferencia entre la sábana del trance y el
 *                blip estrecho del psytrance.
 *   · filo     — % de energía por encima de 2,5·f0 (mismo criterio que audit:timbre y
 *                que instrument-timbre-probe, para que las tres sean comparables).
 *   · cuerpo   — nivel RMS del sostenido.
 *   · caida    — ms desde el pico hasta −20 dB: la cola (release).
 *
 * A/B AUTOMÁTICO — la razón de ser de la sonda:
 *   node scripts/eval/genre-timbre-probe.js --knobs=GENRE_SYNTH_CHARACTER=false --out=reportes/sin.json
 *   node scripts/eval/genre-timbre-probe.js --out=reportes/con.json
 *   node scripts/eval/genre-timbre-probe.js --comparar=reportes/sin.json,reportes/con.json
 * Si la capa hace lo que dice, la separación media entre géneros sube y los gemelos bajan.
 *
 * LÍMITE HONESTO: mide lo que sale por el bus, no si suena BIEN. Dos géneros bien
 * separados pueden ser los dos feos. El oído sigue siendo la última palabra.
 *
 * Uso:
 *   node scripts/eval/genre-timbre-probe.js
 *   node scripts/eval/genre-timbre-probe.js --presets=supersaw,acid --generos=techno,trance
 *   node scripts/eval/genre-timbre-probe.js --nota=60 --repeticiones=3 --out=reportes/x.json
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

const argVal = (nombre, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hit ? hit.split('=').slice(1).join('=') : def;
};

// Los electrónicos: la familia donde el carácter de síntesis está activo.
const GENEROS = String(argVal('generos', [
  'techno', 'hardtechno', 'minimal', 'acid', 'house', 'deephouse', 'techhouse',
  'trance', 'psytrance', 'goa', 'edm', 'synthwave', 'drumandbass',
  'breakbeat', 'dubstep', 'gabber', 'hardcore', 'industrial', 'dark', 'jungle',
].join(','))).split(',').map((s) => s.trim()).filter(Boolean);

// supersaw es el más revelador: lo comparten techno, edm, trance, dnb y hardcore, así que
// cualquier separación que se vea aquí la produce el carácter, no el preset.
const PRESETS = String(argVal('presets', 'supersaw')).split(',').map((s) => s.trim()).filter(Boolean);
const NOTA = Math.round(Number(argVal('nota', 60)) || 60);
const REPETICIONES = Math.max(1, Math.min(9, Number(argVal('repeticiones', 3)) || 3));
const UMBRAL_GEMELO = Number(argVal('umbral', 0.12)) || 0.12;
const OUT = argVal('out', '');
const COMPARAR = argVal('comparar', '');

const KNOBS = String(argVal('knobs', '')).split(',').map((s) => s.trim()).filter(Boolean)
  .map((par) => {
    const [nombre, valor] = par.split('=');
    let v = valor;
    if (valor === 'false') v = false;
    else if (valor === 'true') v = true;
    else if (valor !== undefined && valor !== '' && !Number.isNaN(Number(valor))) v = Number(valor);
    return { nombre, valor: v };
  });

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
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
    s.listen(0, '127.0.0.1', () => resolve(s));   // puerto 0 = el SO da uno libre (sin colisiones)
  });
}

/** Toca `preset` en `genero` y devuelve el vector de timbre medido en el bus. */
async function sondear(page, genero, preset, nota, repeticiones, knobs) {
  return page.evaluate(async ({ genero, preset, nota, repeticiones, knobs }) => {
    const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
    const fallo = (motivo) => ({ error: motivo });

    if (typeof window.createAudioGraph === 'function' && !window.audioCtx) {
      try { window.createAudioGraph(); if (typeof window.attachChannelControls === 'function') window.attachChannelControls(); } catch (_e) {}
    }
    const ctx = window.audioCtx;
    if (!ctx) return fallo('sin audioCtx');
    try { if (ctx.state === 'suspended') await ctx.resume(); } catch (_e) {}
    if (ctx.state !== 'running') return fallo(`audioCtx en ${ctx.state}`);

    for (const knob of (knobs || [])) { try { window[knob.nombre] = knob.valor; } catch (_e) {} }

    // AISLAMIENTO. La primera versión medía con lo que hubiera sonando: el transporte, la
    // capa de atmósfera y los FX de transición del cambio de género entraban por el mismo bus
    // y la misma nota daba 486 Hz en una pasada y 695 en la siguiente. Sin esto, las
    // diferencias entre géneros son indistinguibles del ruido de fondo.
    try { if (window.state && window.state.playing && typeof window.togglePlay === 'function') window.togglePlay(); } catch (_e) {}
    window.ATMOSPHERE_ENABLED = false  // el knob real (atmosphere-layer.js:19); ATMOSPHERE_LAYER no lo lee nadie;
    window.PSYCHOACTIVE_LAYER = false;
    window.GENRE_SIGNATURE_FX = false;      // sirenas/zaps/reverse crash: sonarían encima de la nota
    window.TRANSITION_EAR_CANDY = false;

    // El género define la cadena. Lock para que la rotación no lo cambie a media medida.
    if (typeof window.setAutoComposerGenre === 'function') {
      window.setAutoComposerGenre(genero, { apply: true });
    } else if (window.state) { window.state.autoComposerGenre = genero; }
    if (window.state) {
      window.state.autoComposerGenreManualLock = true;
      window.state.autoComposerLockedGenre = genero;
      // Preset SINTÉTICO explícito: sin banco real que resolver, la voz cae a la ruta synth,
      // que es la que aplica el carácter de género. Se VERIFICA abajo con __voiceTrace: dar
      // por hecho que sonó el synth es justo el error que haría inútil toda la sonda.
      window.state.instrumentPreset = preset;
      window.state.instrumentSampleBuffer = null;
    }
    await esperar(120);

    if (typeof window.triggerInstrumentOneShotAt !== 'function') return fallo('sin triggerInstrumentOneShotAt');

    const salida = window.instrumentOutSum || window.instrumentBus || window.masterOutputGain || window.masterBus;
    const puntoDeEscucha = window.instrumentOutSum ? 'instrumentOutSum'
      : (window.instrumentBus ? 'instrumentBus' : 'master');
    if (!salida) return fallo('sin bus donde escuchar');

    const analizador = ctx.createAnalyser();
    analizador.fftSize = 4096;
    analizador.smoothingTimeConstant = 0;
    salida.connect(analizador);
    const ondas = new Float32Array(analizador.fftSize);
    const espectro = new Float32Array(analizador.frequencyBinCount);
    const hzPorBin = ctx.sampleRate / analizador.fftSize;
    const f0 = 440 * 2 ** ((nota - 69) / 12);
    const sueloFilo = Math.max(2000, f0 * 2.5);

    const rmsAhora = () => {
      analizador.getFloatTimeDomainData(ondas);
      let suma = 0;
      for (let i = 0; i < ondas.length; i += 1) suma += ondas[i] * ondas[i];
      return Math.sqrt(suma / ondas.length);
    };
    const mediana = (xs) => {
      const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
      return v.length ? v[Math.floor(v.length / 2)] : null;
    };

    const DURACION = 0.45;
    const tomas = [];
    let rutaVista = '';
    let presetVisto = '';
    let descartadas = 0;
    for (let repeticion = 0; repeticion < repeticiones; repeticion += 1) {
      // Esperar a que la cola anterior caiga: medir sobre el rastro del disparo previo
      // mezcla dos sonidos y falsea sobre todo la anchura.
      // ESPERA DE SILENCIO GENEROSA. Con tope de 1500 ms, los géneros de cola larga (house y
      // deep house: release largo + reverb propia) no llegaban a callarse y la toma siguiente
      // se medía ENCIMA del rastro de la anterior. No era un sesgo pequeño: la dispersión de
      // la anchura en house era de 9.3 (930 %) frente a 0.36 en techno — o sea que house solo
      // producía ruido. El tope alto cuesta segundos; medir sobre un rastro cuesta la validez.
      let silencio = rmsAhora();
      const tope = performance.now() + 4000;
      while (silencio > 0.0015 && performance.now() < tope) { await esperar(80); silencio = rmsAhora(); }
      await esperar(150);

      // EL PRESET SE FIJA ANTES DE CADA DISPARO, no una vez por género. `setAutoComposerGenre`
      // sigue trabajando después de devolver (carga bancos, reasigna instrumentos de pista) y
      // pisaba `instrumentPreset`: en la tanda de 20 géneros, 17 acabaron midiendo el
      // instrumento que el género asigna a su pista lead en vez del preset pedido. Se veía en
      // los datos —trance daba 926 Hz en una tanda corta y 486 en la larga, y aparecían tres
      // grupos de valores calcados— pero una sonda no debe depender de que alguien mire los
      // datos con lupa: por eso además se valida CADA toma contra la traza.
      // trackId 'probe' a propósito: un nombre que ningún blueprint usa, para que no se
      // resuelva un instrumento por pista y quede el preset que pedimos.
      if (window.state) {
        window.state.instrumentPreset = preset;
        window.state.instrumentSampleBuffer = null;
      }
      window.__traceVoices = true;
      window.__voiceTrace = [];
      try {
        window.triggerInstrumentOneShotAt(nota, ctx.currentTime + 0.02, DURACION, 0.9, {
          stable: true, trackId: 'probe',
        });
      } catch (_e) { continue; }

      // UNA SOLA PASADA para envolvente y espectro. Medir la caída en un bucle aparte
      // DESPUÉS del cuerpo daba 0 ms en casi todos los géneros: para cuando arrancaba, la
      // nota (450 ms) ya había pasado su pico y el RMS estaba por debajo del umbral, así que
      // el cronómetro medía cero desde el primer instante. Con la envolvente entera guardada,
      // la caída se calcula DESDE EL PICO REAL, que es lo que se quería medir.
      const VENTANA_MS = 15;
      const DURACION_CAPTURA_MS = 1600;
      const envolvente = [];
      const acumulado = new Float64Array(analizador.frequencyBinCount);
      let ventanas = 0;
      const arranque = performance.now();
      while (performance.now() - arranque < DURACION_CAPTURA_MS) {
        const transcurrido = performance.now() - arranque;
        envolvente.push({ t: transcurrido, rms: rmsAhora() });
        // El ESPECTRO solo del cuerpo sostenido (120-400 ms): el ataque dispara el centroide
        // y la cola lo hunde; promediar la nota entera mezcla las tres cosas.
        if (transcurrido >= 120 && transcurrido <= 400) {
          analizador.getFloatFrequencyData(espectro);
          for (let i = 0; i < espectro.length; i += 1) acumulado[i] += 10 ** (espectro[i] / 10);
          ventanas += 1;
        }
        await esperar(VENTANA_MS);
      }
      if (!ventanas) continue;
      let rmsMax = 0; let indicePico = 0;
      for (let i = 0; i < envolvente.length; i += 1) {
        if (envolvente[i].rms > rmsMax) { rmsMax = envolvente[i].rms; indicePico = i; }
      }
      if (rmsMax <= 0.0008) continue;   // no llegó a sonar: no se inventa una medida
      const umbralCaida = rmsMax * 0.1;      // −20 dB
      let caidaMs = DURACION_CAPTURA_MS;
      for (let i = indicePico; i < envolvente.length; i += 1) {
        if (envolvente[i].rms <= umbralCaida) { caidaMs = envolvente[i].t - envolvente[indicePico].t; break; }
      }

      let total = 0; let centroPonderado = 0; let energiaFilo = 0; let picoBin = 0;
      for (let i = 0; i < acumulado.length; i += 1) {
        const energia = acumulado[i] / ventanas;
        total += energia;
        centroPonderado += energia * (i * hzPorBin);
        if (i * hzPorBin >= sueloFilo) energiaFilo += energia;
        if (energia > picoBin) picoBin = energia;
      }
      if (!(total > 0)) continue;
      const centroide = centroPonderado / total;
      // Dispersión espectral: raíz de la varianza ponderada. El unísono ensancha los picos.
      let varianza = 0;
      for (let i = 0; i < acumulado.length; i += 1) {
        const energia = acumulado[i] / ventanas;
        varianza += energia * ((i * hzPorBin) - centroide) ** 2;
      }
      const anchura = Math.sqrt(varianza / total);

      // La traza que importa es la de la VOZ (SYNTH / ABORT), no la primera entrada que
      // tenga campo `ruta` — ahí hay un 'ENTER' de entrada a la función que no dice nada de
      // por dónde salió el sonido. Sin este filtro la sonda se autodeclaraba inválida.
      const traza = (window.__voiceTrace || []).find((t) => t && /^(SYNTH|ABORT)$/.test(String(t.ruta || '')));
      if (traza) { rutaVista = String(traza.ruta || ''); presetVisto = String(traza.preset || ''); }
      // TOMA DESCARTADA si no sonó el preset pedido. Una medida de "otro sonido" es peor que
      // no tener medida: se promedia con las buenas y el informe miente con cara de dato.
      if (presetVisto && presetVisto !== preset) { descartadas += 1; continue; }
      if (rutaVista && rutaVista !== 'SYNTH') { descartadas += 1; continue; }
      tomas.push({ centroide, anchura, filo: (energiaFilo / total) * 100, cuerpo: rmsMax, caidaMs });
    }
    window.__traceVoices = false;
    if (!tomas.length) {
      return fallo(descartadas
        ? `sonó otro preset (${presetVisto || '?'}) en las ${descartadas} tomas`
        : 'ninguna toma válida (¿la voz no llegó a sonar?)');
    }

    // DISPERSIÓN = (max−min)/mediana por eje, promediada. Es el margen de error DE LA PROPIA
    // sonda: si supera a la distancia entre dos géneros, esa distancia no significa nada.
    // COEFICIENTE DE VARIACIÓN (desviación típica / media), no (max−min)/mediana.
    // El rango CRECE con el número de tomas por construcción —más tiradas, más ocasiones de
    // pillar un extremo— así que la versión anterior penalizaba medir más: al subir de 3 a 7
    // repeticiones el "ruido" pasó de 0,16 a 0,26 sin que la medida hubiera empeorado, y
    // hacía incomparables dos tandas con distinto número de repeticiones. El CV es estable
    // respecto a N y sí se puede comparar entre tandas.
    const dispersionDe = (valores) => {
      const v = valores.filter(Number.isFinite);
      if (v.length < 2) return 0;
      const media = v.reduce((a, b) => a + b, 0) / v.length;
      if (!media) return 0;
      const varianza = v.reduce((acc, x) => acc + (x - media) ** 2, 0) / v.length;
      return Math.sqrt(varianza) / Math.abs(media);
    };
    // Misma cesta de ejes que la comparación (sin `cuerpo`): el margen de error tiene que
    // medirse sobre lo que de verdad se compara, o no dice nada útil.
    const ejesRuido = ['centroide', 'anchura', 'caidaMs'];
    const dispersionPorEje = {};
    for (const eje of ejesRuido) dispersionPorEje[eje] = +dispersionDe(tomas.map((t) => t[eje])).toFixed(4);
    const dispersion = ejesRuido.reduce((acc, eje) => acc + dispersionPorEje[eje], 0) / ejesRuido.length;

    return {
      puntoDeEscucha,
      rutaVista,
      presetVisto,
      tomas: tomas.length,
      descartadas,
      dispersion: +dispersion.toFixed(4),
      dispersionPorEje,
      // Tomas en crudo: permite recalcular métricas de ruido sin repetir una tanda de 20 min.
      // La primera versión solo guardaba medianas y hubo que volver a medir para cambiar la
      // fórmula de dispersión.
      tomasCrudas: tomas.map((t) => ({
        centroide: Math.round(t.centroide), anchura: Math.round(t.anchura),
        filo: +t.filo.toFixed(2), caidaMs: Math.round(t.caidaMs),
      })),
      brillo: Math.round(mediana(tomas.map((t) => t.centroide))),
      anchura: Math.round(mediana(tomas.map((t) => t.anchura))),
      filo: +mediana(tomas.map((t) => t.filo)).toFixed(2),
      cuerpo: +mediana(tomas.map((t) => t.cuerpo)).toFixed(5),
      caidaMs: Math.round(mediana(tomas.map((t) => t.caidaMs))),
    };
  }, { genero, preset, nota, repeticiones, knobs });
}

// ── distancia entre géneros ──────────────────────────────────────────────────────────────
// Cada eje se normaliza por su propio rango en la tanda (z-min-max): comparar Hz con ms o con
// porcentajes en crudo dejaría que el brillo —que se mueve en miles— tapara a los demás.
function vectoresNormalizados(fichas) {
  // `cuerpo` (RMS absoluto) NO entra: el nivel no es timbre —el mismo sonido más bajo sigue
  // siendo el mismo sonido— y además es el eje más ruidoso de todos, porque el limitador y el
  // lazo de loudness del máster tienen MEMORIA y responden distinto según lo que sonó antes.
  // Metiéndolo, el ruido de medición doblaba a la señal y ninguna comparación se sostenía.
  // Se sigue midiendo e informando (dice si un género sale flojo), pero no pesa en la distancia.
  const ejes = ['brillo', 'anchura', 'filo', 'caidaMs'];
  const rangos = {};
  for (const eje of ejes) {
    const valores = fichas.map((f) => Number(f[eje])).filter(Number.isFinite);
    rangos[eje] = { min: Math.min(...valores), max: Math.max(...valores) };
  }
  return fichas.map((ficha) => ({
    genero: ficha.genero,
    v: ejes.map((eje) => {
      const { min, max } = rangos[eje];
      const span = max - min;
      return span > 0 ? (Number(ficha[eje]) - min) / span : 0.5;
    }),
  }));
}
const distancia = (a, b) => Math.sqrt(a.reduce((acc, x, i) => acc + (x - b[i]) ** 2, 0)) / Math.sqrt(a.length);

// Por encima de esta dispersión, la medida de ese género es ruido: repetir la misma nota
// cambia más que cambiar de género. Se informa aparte y NO entra en las distancias — promediar
// una medida mala con las buenas contamina el resultado entero y lo hace indefendible.
// 0,35 de COEFICIENTE DE VARIACIÓN: un ±35 % al repetir la misma nota ya no describe un
// timbre. (Era 1.0 cuando la dispersión se medía como (max−min)/mediana, que da números
// bastante más grandes; al cambiar a CV hubo que recalibrar o no habría excluido a nadie.)
const DISPERSION_MAXIMA_FIABLE = Number(argVal('umbralRuido', 0.35)) || 0.35;

function analizar(fichas, preset) {
  const medidas = fichas.filter((f) => !f.error);
  const inestables = medidas.filter((f) => Number(f.dispersion) > DISPERSION_MAXIMA_FIABLE);
  const validas = medidas.filter((f) => !(Number(f.dispersion) > DISPERSION_MAXIMA_FIABLE));
  if (validas.length < 2) return null;
  const vectores = vectoresNormalizados(validas);
  const parejas = [];
  for (let i = 0; i < vectores.length; i += 1) {
    for (let j = i + 1; j < vectores.length; j += 1) {
      parejas.push({ a: vectores[i].genero, b: vectores[j].genero, d: +distancia(vectores[i].v, vectores[j].v).toFixed(4) });
    }
  }
  parejas.sort((x, y) => x.d - y.d);
  const media = parejas.reduce((acc, p) => acc + p.d, 0) / parejas.length;
  const dispersiones = validas.map((f) => Number(f.dispersion)).filter(Number.isFinite);
  const ruido = dispersiones.length ? dispersiones.reduce((a, b) => a + b, 0) / dispersiones.length : null;
  return {
    preset,
    parejas,
    inestables: inestables.map((f) => ({ genero: f.genero, dispersion: f.dispersion })),
    separacionMedia: +media.toFixed(4),
    ruidoMedio: ruido === null ? null : +ruido.toFixed(4),
    gemelos: parejas.filter((p) => p.d < UMBRAL_GEMELO),
  };
}

function imprimir(resultado, fichas) {
  const fichasParaRuido = fichas.filter((f) => !f.error && Number.isFinite(Number(f.dispersion)));
  console.log(`\n  FICHA POR GÉNERO — preset "${resultado.preset}", nota MIDI ${NOTA}\n`);
  console.log('  ' + 'género'.padEnd(14) + 'brillo Hz'.padEnd(12) + 'anchura Hz'.padEnd(13) + 'filo %'.padEnd(9) + 'cuerpo'.padEnd(10) + 'caída ms');
  console.log('  ' + '─'.repeat(68));
  for (const f of fichas) {
    if (f.error) { console.log('  ' + f.genero.padEnd(14) + '(' + f.error + ')'); continue; }
    console.log('  ' + f.genero.padEnd(14) + String(f.brillo).padEnd(12) + String(f.anchura).padEnd(13)
      + String(f.filo).padEnd(9) + String(f.cuerpo).padEnd(10) + String(f.caidaMs));
  }
  console.log(`\n  PAREJAS MÁS PARECIDAS (0 = timbre idéntico · umbral de gemelo ${UMBRAL_GEMELO})\n`);
  for (const p of resultado.parejas.slice(0, 10)) {
    console.log('  ' + `${p.a} ↔ ${p.b}`.padEnd(34) + p.d.toFixed(4) + (p.d < UMBRAL_GEMELO ? '  ⚠ GEMELOS TÍMBRICOS' : ''));
  }
  console.log(`\n  separación media: ${resultado.separacionMedia}  ·  gemelos: ${resultado.gemelos.length}`);
  if (resultado.ruidoMedio !== null) {
    // SEÑAL vs RUIDO. Una sonda que no declara su propio margen de error invita a creerse
    // diferencias que son de la medición. Si repetir la MISMA nota en el MISMO género varía
    // tanto como cambiar de género, el informe no sostiene ninguna conclusión.
    console.log(`  ruido de la medición (repetir la misma nota): ${resultado.ruidoMedio}`);
    const relacion = resultado.ruidoMedio > 0 ? resultado.separacionMedia / resultado.ruidoMedio : Infinity;
    if (relacion < 2) {
      console.log(`  ⚠ NO CONCLUYENTE: la separación entre géneros (${resultado.separacionMedia}) no llega al`);
      console.log(`    doble del ruido de medición (${resultado.ruidoMedio}). Sube --repeticiones o aísla más`);
      console.log('    la sonda antes de creerte estas diferencias.');
    } else {
      console.log(`  señal/ruido: ${relacion.toFixed(1)}× — las diferencias superan al margen de medición.`);
    }
    // Señalar QUÉ géneros son los ruidosos: el promedio global esconde que a veces el
    // problema es uno solo (house lo era, por su cola larga) y no la sonda entera.
    if (resultado.inestables && resultado.inestables.length) {
      console.log('  EXCLUIDOS por medida inestable (repetir la nota varía más que cambiar de género):');
      for (const f of resultado.inestables) console.log(`    · ${f.genero} — dispersión ${f.dispersion}`);
    }
  }
}

(async () => {
  // Modo comparación: dos informes previos (típicamente con y sin la capa de carácter).
  if (COMPARAR) {
    const [rutaA, rutaB] = COMPARAR.split(',').map((s) => s.trim());
    const a = JSON.parse(fs.readFileSync(path.resolve(repo, rutaA), 'utf8'));
    const b = JSON.parse(fs.readFileSync(path.resolve(repo, rutaB), 'utf8'));
    console.log('\n  COMPARATIVA DE TIMBRE\n');
    console.log('  ' + 'preset'.padEnd(12) + 'separación A'.padEnd(15) + 'separación B'.padEnd(15) + 'gemelos A→B'.padEnd(14) + 'géneros');
    console.log('  ' + '─'.repeat(70));
    for (const preset of Object.keys(a.presets || {})) {
      const fichasA = (a.presets[preset] || []);
      const fichasB = (b.presets[preset] || []);
      if (!fichasB.length) continue;
      // CONJUNTO COMÚN. Cada tanda excluye por su cuenta los géneros de medida inestable, así
      // que A y B pueden acabar comparando poblaciones distintas — y la separación media
      // depende de QUIÉN entra. Comparar 9 géneros contra 8 y llamarlo mejora es un error de
      // bulto: aquí se recalculan LAS DOS sobre los géneros fiables en AMBOS informes.
      const fiables = (fichas) => new Set(fichas
        .filter((f) => !f.error && !(Number(f.dispersion) > DISPERSION_MAXIMA_FIABLE))
        .map((f) => f.genero));
      const comunes = [...fiables(fichasA)].filter((g) => fiables(fichasB).has(g));
      if (comunes.length < 2) { console.log(`  ${preset}: menos de 2 géneros fiables en común`); continue; }
      const analisisA = analizar(fichasA.filter((f) => comunes.includes(f.genero)), preset);
      const analisisB = analizar(fichasB.filter((f) => comunes.includes(f.genero)), preset);
      if (!analisisA || !analisisB) continue;
      const flecha = analisisB.separacionMedia > analisisA.separacionMedia ? ' ↑'
        : (analisisB.separacionMedia < analisisA.separacionMedia ? ' ↓' : '  ');
      const delta = ((analisisB.separacionMedia / analisisA.separacionMedia - 1) * 100).toFixed(1);
      console.log('  ' + preset.padEnd(12)
        + String(analisisA.separacionMedia).padEnd(15)
        + (String(analisisB.separacionMedia) + flecha).padEnd(15)
        + `${analisisA.gemelos.length} → ${analisisB.gemelos.length}`.padEnd(14)
        + `${comunes.length} comunes (${delta}%)`);
      const excluidos = [...new Set([...fichasA, ...fichasB]
        .filter((f) => !f.error && Number(f.dispersion) > DISPERSION_MAXIMA_FIABLE)
        .map((f) => f.genero))];
      if (excluidos.length) console.log(`    (fuera por medida inestable en alguna de las dos: ${excluidos.join(', ')})`);
    }
    console.log(`\n  A = ${rutaA}\n  B = ${rutaB}\n`);
    return;
  }

  const servidor = await arrancarServidor();
  const url = `http://127.0.0.1:${servidor.address().port}/index.html`;
  let navegador = null;
  const informe = { nota: NOTA, repeticiones: REPETICIONES, knobs: KNOBS, presets: {}, analisis: [] };
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const page = await navegador.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 6000));

    for (const preset of PRESETS) {
      const fichas = [];
      for (const genero of GENEROS) {
        process.stdout.write(`\r  midiendo ${preset} · ${genero}...            `);
        const medida = await sondear(page, genero, preset, NOTA, REPETICIONES, KNOBS);
        fichas.push(Object.assign({ genero }, medida));
      }
      process.stdout.write('\r' + ' '.repeat(60) + '\r');
      const rutas = [...new Set(fichas.map((f) => f.rutaVista).filter(Boolean))];
      const presetsVistos = [...new Set(fichas.map((f) => f.presetVisto).filter(Boolean))];
      console.log(`\n  [ruta verificada] ${rutas.join(', ') || '(sin traza)'} · preset que sonó: ${presetsVistos.join(', ') || '(sin traza)'}`);
      if (rutas.length && !rutas.includes('SYNTH')) {
        console.log('  ⚠ NO se midió la ruta de síntesis: la medida no dice nada del carácter por género.');
      }
      informe.presets[preset] = fichas;
      const analisis = analizar(fichas, preset);
      if (analisis) { informe.analisis.push(analisis); imprimir(analisis, fichas); }
      else console.log('  (menos de 2 géneros medidos: no hay comparación posible)');
    }

    if (OUT) {
      const destino = path.resolve(repo, OUT);
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.writeFileSync(destino, JSON.stringify(informe, null, 2));
      console.log(`\n  informe → ${path.relative(repo, destino)}`);
    }
    console.log('\n  OJO: esto mide lo que SALE por el bus, no si suena bien. Dos géneros bien');
    console.log('  separados pueden ser los dos feos. El oído sigue siendo la última palabra.\n');
  } catch (err) {
    console.error('  error:', err && err.message);
    process.exitCode = 2;
  } finally {
    if (navegador) await navegador.close();
    servidor.close();
  }
})();

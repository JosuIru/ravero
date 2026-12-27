#!/usr/bin/env node
/**
 * PERFIL DE TIMBRE DE LOS VIENTOS — "suenan nasales, nunca cálidos con brillo".
 * ============================================================================
 * Queja recurrente y nunca medida. "Nasal" no es una opinión vaga: es un perfil
 * espectral concreto — mucha energía en 800-2000 Hz (la banda de la voz "de
 * nariz") y poca por encima de 5 kHz (el aire y el brillo de un metal real).
 *
 * Esta sonda mide ESE perfil, banco por banco y muestra por muestra, con el
 * mismo decodificador que usa la app (Chrome lee FLAC; python del repo no).
 * Bandas: cuerpo 100-300 · medios 300-800 · NASAL 800-2000 · presencia 2-5k ·
 * aire 5-12k. Y da dos cifras de lectura directa:
 *
 *   nasalidad = nasal / (presencia + aire)   → cuánto más "de nariz" que brillante
 *   centroide = dónde está el centro de gravedad del espectro
 *
 * Sirve para distinguir las dos causas posibles, que piden arreglos opuestos:
 *   a) el SAMPLE ya es nasal (banco equivocado, capa pp, instrumento que no es
 *      el que dice el nombre) → se arregla eligiendo mejor material;
 *   b) el sample está bien y la CADENA le quita el brillo (filtro, EQ, sample
 *      rate) → se arregla en la cadena, y cambiar de banco no serviría de nada.
 *
 * Uso:
 *   node scripts/eval/wind-timbre-probe.js
 *   node scripts/eval/wind-timbre-probe.js --bancos=trumpet,sax-phil
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const repo = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const DIR_BANCOS = path.join(repo, 'assets', 'multisamples', 'ready-lite');

function argVal(nombre, porDefecto) {
  const con = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return con ? con.slice(nombre.length + 3) : porDefecto;
}

const BANCOS_VIENTO = String(argVal('bancos', '')).split(',').map((s) => s.trim()).filter(Boolean);
const POR_BANCO = Math.max(1, Number(argVal('muestras', '3')) || 3);

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.wav': 'audio/wav', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
function arrancarServidor() {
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

/** Bancos de viento presentes en el repo, con unas pocas muestras representativas. */
function localizarMuestras() {
  const patronViento = /(trumpet|sax|clarinet|flute|horn|trombone|oboe|bassoon|recorder|ney|mizmar|bagpipe|whistle)/i;
  // Con --bancos explícitos se ignora el patrón: sirve para meter REFERENCIAS que no son
  // viento (violín, guitarra, piano) y saber si un 1% de aire es poco o es lo normal.
  const bancos = fs.readdirSync(DIR_BANCOS, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .filter((n) => (BANCOS_VIENTO.length ? BANCOS_VIENTO.includes(n) : patronViento.test(n)));
  const salida = [];
  for (const banco of bancos) {
    const dir = path.join(DIR_BANCOS, banco);
    const ficheros = fs.readdirSync(dir).filter((f) => /\.(flac|wav|ogg|mp3)$/i.test(f)).sort();
    if (!ficheros.length) continue;
    // Muestras repartidas por el rango (grave / media / aguda), no las 3 primeras.
    const paso = Math.max(1, Math.floor(ficheros.length / POR_BANCO));
    const elegidas = [];
    for (let i = 0; i < ficheros.length && elegidas.length < POR_BANCO; i += paso) elegidas.push(ficheros[i]);
    salida.push({ banco, ficheros: elegidas.map((f) => `assets/multisamples/ready-lite/${banco}/${f}`) });
  }
  return salida;
}

(async () => {
  const servidor = await arrancarServidor();
  const puerto = servidor.address().port;
  const objetivos = localizarMuestras();
  if (!objetivos.length) { console.log('No se encontraron bancos de viento.'); servidor.close(); return; }

  let navegador;
  try {
    navegador = await puppeteer.launch({
      executablePath: CHROME, headless: 'new', protocolTimeout: 0,
      args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-device-for-media-stream'],
    });
    const pagina = await navegador.newPage();
    await pagina.goto(`http://127.0.0.1:${puerto}/index.html`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    if (process.argv.includes('--corregido')) {
      await pagina.waitForFunction(() => typeof window.corregirTimbreDeMuestra === 'function', { timeout: 30000 });
      await pagina.evaluate(() => { window.__PROBE_CORREGIDO = true; });
      console.log('  (midiendo CON la corrección de timbre aplicada)');
    }

    const RESUMEN = process.argv.includes('--resumen');
    if (!RESUMEN) {
      console.log('\n  PERFIL DE TIMBRE — % de energía por banda (del sample ORIGINAL, sin cadena)\n');
      console.log('  banco / muestra                          cuerpo  medios  NASAL   presen.  aire   nasalidad  centroide');
    }
    const porBanco = {};

    for (const objetivo of objetivos) {
      for (const url of objetivo.ficheros) {
        const r = await pagina.evaluate(async (u) => {
          const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1024, 44100);
          let buffer;
          try {
            const resp = await fetch(u);
            if (!resp.ok) return { error: 'HTTP ' + resp.status };
            buffer = await ctx.decodeAudioData(await resp.arrayBuffer());
            // --corregido: mide el timbre TRAS la corrección por banco (lo que de verdad
            // suena), no el del fichero crudo. Es el lazo cerrado para calibrarla.
            if (window.__PROBE_CORREGIDO && typeof window.corregirTimbreDeMuestra === 'function') {
              buffer = await window.corregirTimbreDeMuestra(buffer, u);
            }
          } catch (e) { return { error: String(e.message || e).slice(0, 60) }; }

          const datos = buffer.getChannelData(0);
          const sr = buffer.sampleRate;
          // Ventana estable: se salta el ataque (primeros 80 ms) y toma 1 s de cuerpo.
          const desde = Math.min(datos.length - 1, Math.round(sr * 0.08));
          const hasta = Math.min(datos.length, desde + sr);
          const n = 2048;
          const bandas = { cuerpo: [100, 300], medios: [300, 800], nasal: [800, 2000], presencia: [2000, 5000], aire: [5000, 12000] };
          const suma = { cuerpo: 0, medios: 0, nasal: 0, presencia: 0, aire: 0 };
          let sumaMagnitud = 0;
          let sumaPonderada = 0;
          let ventanas = 0;
          // DFT por bandas (Goertzel sobre el centro de cada tercio de octava): más barato
          // que una FFT completa y suficiente para un perfil.
          const frecuencias = [];
          for (let f = 100; f <= 12000; f *= Math.pow(2, 1 / 3)) frecuencias.push(f);
          for (let inicio = desde; inicio + n < hasta; inicio += n) {
            ventanas += 1;
            for (const f of frecuencias) {
              const w = 2 * Math.PI * f / sr;
              const coef = 2 * Math.cos(w);
              let s0 = 0; let s1 = 0; let s2 = 0;
              for (let i = 0; i < n; i += 1) {
                s0 = datos[inicio + i] + coef * s1 - s2;
                s2 = s1; s1 = s0;
              }
              const mag = Math.sqrt(s1 * s1 + s2 * s2 - coef * s1 * s2) / n;
              sumaMagnitud += mag;
              sumaPonderada += mag * f;
              for (const [nombre, [lo, hi]] of Object.entries(bandas)) {
                if (f >= lo && f < hi) suma[nombre] += mag;
              }
            }
          }
          if (!ventanas || !sumaMagnitud) return { error: 'sin señal' };
          const total = Object.values(suma).reduce((a, b) => a + b, 0) || 1;
          const pct = {};
          for (const k of Object.keys(suma)) pct[k] = (100 * suma[k]) / total;
          return {
            pct,
            centroide: Math.round(sumaPonderada / sumaMagnitud),
            nasalidad: suma.nasal / Math.max(1e-9, suma.presencia + suma.aire),
            duracion: Number(buffer.duration.toFixed(2)),
          };
        }, url);

        const etiqueta = `${objetivo.banco}/${url.split('/').pop()}`;
        if (r.error) { if (!RESUMEN) console.log(`  ${etiqueta.padEnd(40)} ✗ ${r.error}`); continue; }
        (porBanco[objetivo.banco] = porBanco[objetivo.banco] || []).push(r);
        if (RESUMEN) continue;
        const f = (x) => String(Math.round(x)).padStart(5) + '%';
        const alarma = r.nasalidad > 2.5 ? '  ← NASAL' : (r.nasalidad < 0.8 ? '  ← brillante' : '');
        console.log(`  ${etiqueta.padEnd(40)}${f(r.pct.cuerpo)}${f(r.pct.medios)}${f(r.pct.nasal)}${f(r.pct.presencia)}${f(r.pct.aire)}   ${r.nasalidad.toFixed(2).padStart(6)}   ${String(r.centroide).padStart(5)} Hz${alarma}`);
      }
    }
    if (RESUMEN) {
      console.log('\n  MEDIANA POR BANCO (n muestras)\n');
      console.log('  banco                             n   nasalidad  NASAL%  presen.%  aire%  centroide');
      const mediana = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
      Object.entries(porBanco)
        .map(([banco, rs]) => ({ banco, n: rs.length,
          nas: mediana(rs.map((r) => r.nasalidad)),
          pn: mediana(rs.map((r) => r.pct.nasal)),
          pp: mediana(rs.map((r) => r.pct.presencia)),
          pa: mediana(rs.map((r) => r.pct.aire)),
          c: mediana(rs.map((r) => r.centroide)) }))
        .sort((a, b) => a.nas - b.nas)
        .forEach((x) => console.log(`  ${x.banco.padEnd(32)}${String(x.n).padStart(3)}   ${x.nas.toFixed(2).padStart(7)}  ${x.pn.toFixed(0).padStart(5)}%  ${x.pp.toFixed(0).padStart(6)}%  ${x.pa.toFixed(0).padStart(4)}%   ${String(x.c).padStart(5)} Hz`));
    }
    console.log('\n  nasalidad = energía 800-2000 Hz / (presencia 2-5k + aire 5-12k). >2.5 = de nariz · <0.8 = brillante\n');
  } finally {
    if (navegador) await navegador.close();
    servidor.close();
  }
})();

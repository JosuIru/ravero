#!/usr/bin/env node
/**
 * MÉTODOS QUE NO SUENAN — ¿qué métodos de los módulos no se ejecutan ni una vez en una canción entera? (2026-10-29)
 * ================================================================================================
 * La deriva de género (09-09) estuvo siete semanas sin sonar y ninguna vara lo vio: la función existía, su
 * llamador también, pero la condición que la disparaba no se cumplía nunca (checkMacroPhaseTransition no ve
 * cambios desde que la fase se mueve cada compás). check:mudas mira lo que nadie LLAMA en el código; esto mira
 * lo que nadie EJECUTA sonando. runtime-coverage.js lo hacía a mano y solo con funciones sueltas de window;
 * aquí van los métodos de los NAMESPACES (`window.MiModulo = { … }`), que es como se escribe el código nuevo.
 *
 * Por cada género graba una canción con el arnés; ANTES de cargar la página pone un contador en cada método de cada
 * namespace del censo de globals (ver ANTES_DE_CARGAR). Al final: los métodos con 0 llamadas en TODOS los géneros.
 * OJO al leerlo: es una lista de CANDIDATOS. Sale también lo que solo dispara la interfaz o el mando, lo que corre
 * solo con ciertas caras o modos (radio, juegos, móvil) y las utilidades de diagnóstico desde la consola.
 *
 * DOS MODOS. Por defecto, el arnés: compone la canción entera pero NO dispara notas ni voces, así que todo lo que
 * corre al sonar (trigger-one-shot, track-step-trigger, la cadena de la voz, el acento 303…) sale a 0 aunque se use
 * en cada nota. `--directo` abre el enlace de verdad (?g=&n=), lo deja sonar `--segundos` y cuenta también eso; es
 * el modo para buscar «escrito y nunca suena». Lo que un módulo llama por DENTRO (sin pasar por window) no se ve en
 * ninguno de los dos: esos van a «uso interno».
 *
 * Uso:
 *   node scripts/audit/metodos-que-no-suenan.js --directo --segundos=90  # 16 géneros, con la página sonando
 *   node scripts/audit/metodos-que-no-suenan.js                          # 16 géneros de todas las familias (arnés)
 *   node scripts/audit/metodos-que-no-suenan.js --genres=techno,house --compases=64
 * Salida: reportes/eval/metodos-que-no-suenan.json (conteos completos) y el resumen por consola.
 * Síntomas: «esto lo escribimos y nunca ha sonado», «función muerta en ejecución», «módulo que no se dispara».
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { abrir, RAIZ } = require('../lib/arnes-cancion');

const argumento = (nombre, porDefecto) => {
  const encontrado = process.argv.find((arg) => arg.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENEROS = String(argumento('genres', 'techno,house,trance,psytrance,goa,drumandbass,dubstep,hardtechno,ambient,rock,jazz,flamenco,reggae,hiphop,celtic,country')).split(',').filter(Boolean);
const COMPASES = Math.max(16, Number(argumento('compases', 96)));
const DIRECTO = process.argv.includes('--directo');
const SEGUNDOS = Math.max(20, Number(argumento('segundos', 90)));

// Modo directo: el enlace de verdad, como determinismo-del-enlace.js (servidor propio, página que suena).
async function conteoEnDirecto(genero) {
  const http = require('http');
  const puppeteer = require(path.join(RAIZ, 'node_modules', 'puppeteer-core'));
  const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  const servidor = await new Promise((resolve) => {
    const nuevo = http.createServer((peticion, respuesta) => {
      let relativa = decodeURIComponent(peticion.url.split('?')[0]);
      if (relativa === '/') relativa = '/index.html';
      const archivo = path.join(RAIZ, relativa);
      if (!archivo.startsWith(RAIZ) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { respuesta.writeHead(404); respuesta.end(); return; }
      respuesta.writeHead(200, { 'Content-Type': MIME[path.extname(archivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(archivo).pipe(respuesta);
    });
    nuevo.listen(0, '127.0.0.1', () => resolve(nuevo));
  });
  const navegador = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 0,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  try {
    const pagina = await navegador.newPage();
    await pagina.evaluateOnNewDocument(ANTES_DE_CARGAR);
    await pagina.goto(`http://127.0.0.1:${servidor.address().port}/index.html?g=${genero}&n=1&s=7`, { waitUntil: 'networkidle2', timeout: 90000 });
    await pagina.waitForFunction(() => window.state && typeof window.setAutoComposerEnabled === 'function' && document.readyState === 'complete', { timeout: 90000 });
    await new Promise((resolve) => setTimeout(resolve, 4000));
    await pagina.evaluate(() => window.setAutoComposerEnabled(true));
    await new Promise((resolve) => setTimeout(resolve, SEGUNDOS * 1000));
    return JSON.parse(await pagina.evaluate(() => JSON.stringify(window.__conteoDeMetodos || {})));
  } finally {
    await navegador.close();
    servidor.close();
  }
}

// ANTES DE CARGAR, no después: muchos módulos copian los métodos de otro al cargar (`const { aplicarX } =
// window.AcabadoFraseoYDinamica`) y llaman a su copia, así que un contador puesto después de la carga no ve esas
// llamadas (la primera versión daba 2.238 de 2.517 «sin ejecutar», con el fraseo de clips entre ellos). Se pone una
// trampa en cada nombre de módulo del censo de globals: cuando el módulo se asigna a window, sus métodos se envuelven
// antes de que nadie los copie. Lo que un módulo añade DESPUÉS (`window.X.metodo = …`) no se cuenta.
const CENSO = require('./globals-baseline.json');
const NOMBRES_DE_MODULO = CENSO.filter((nombre) => /^[A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*$/.test(nombre));
const ANTES_DE_CARGAR = `(() => {
  const conteo = window.__conteoDeMetodos = {};
  const contar = (nombre, modulo) => {
    if (!modulo || typeof modulo !== 'object' || Array.isArray(modulo)) return modulo;
    for (const clave of Object.keys(modulo)) {
      const descriptor = Object.getOwnPropertyDescriptor(modulo, clave);
      if (!descriptor || typeof descriptor.value !== 'function' || !descriptor.writable) continue;
      const original = descriptor.value;
      if (original.__contado || /^class\\b/.test(Function.prototype.toString.call(original))) continue;
      const etiqueta = nombre + '.' + clave;
      if (!(etiqueta in conteo)) conteo[etiqueta] = 0;
      const envuelto = function () { conteo[etiqueta] += 1; return original.apply(this, arguments); };
      envuelto.__contado = true;
      modulo[clave] = envuelto;
    }
    return modulo;
  };
  for (const nombre of ${JSON.stringify(NOMBRES_DE_MODULO)}) {
    let guardado;
    try {
      Object.defineProperty(window, nombre, {
        configurable: true, enumerable: true,
        get() { return guardado; },
        set(valor) { guardado = contar(nombre, valor); },
      });
    } catch (e) { /* propio del navegador: no se toca */ }
  }
})();`;

// LLAMAR NO ES NOMBRAR (2026-10-29, primera pasada): un archivo que solo IMPORTA el método por desestructuración, o lo
// cita en un comentario, no lo llama. Cuenta como llamada de fuera `Modulo.metodo(` / `Modulo?.metodo?.(` o el nombre
// importado seguido de `(`; uso interno es que el propio módulo se llame a sí mismo (eso no pasa por window y no se
// cuenta). Solo lo primero es «llamada escrita que no corre».
function sinComentarios(codigo) {
  return codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}
function clasificar(nunca, archivos, definicionDe) {
  const limpios = new Map(archivos.map((archivo) => [archivo, sinComentarios(archivo.texto)]));
  const clasificacion = { llamadaQueNoCorre: [], soloUsoInterno: [], nadieLaNombra: [] };
  for (const metodo of nunca) {
    const [modulo, clave] = metodo.split('.');
    const casa = definicionDe(modulo);
    const llamadaCalificada = new RegExp(`\\b${modulo}\\??\\.${clave}\\??\\.?\\s*\\(`);
    const importado = new RegExp(`\\{[^}]*\\b${clave}\\b[^}]*\\}\\s*=\\s*(window\\.)?${modulo}\\b`);
    const llamadaSuelta = new RegExp(`(^|[^.\\w])${clave}\\s*\\(`);
    const fuera = archivos.filter((archivo) => {
      if (archivo === casa) return false;
      const codigo = limpios.get(archivo);
      if (!codigo.includes(modulo)) return false;
      return llamadaCalificada.test(codigo) || (importado.test(codigo) && llamadaSuelta.test(codigo.replace(importado, '')));
    }).map((archivo) => archivo.ruta);
    const codigoDeCasa = casa ? limpios.get(casa) : '';
    const llamadasEnCasa = (codigoDeCasa.match(new RegExp(`(^|[^.\\w])${clave}\\s*\\(`, 'gm')) || []).length;
    const definiciones = (codigoDeCasa.match(new RegExp(`function\\s+${clave}\\s*\\(`, 'g')) || []).length;
    if (fuera.length) clasificacion.llamadaQueNoCorre.push({ metodo, casa: casa && casa.ruta, desde: fuera.slice(0, 4) });
    else if (llamadasEnCasa > definiciones) clasificacion.soloUsoInterno.push(metodo);
    else clasificacion.nadieLaNombra.push(metodo);
  }
  return clasificacion;
}

(async () => {
  // --clasificar=reportes/eval/….json: reclasifica un resultado guardado sin volver a escuchar.
  const guardado = argumento('clasificar', '');
  if (guardado) {
    const resultado = JSON.parse(fs.readFileSync(path.resolve(RAIZ, guardado), 'utf8'));
    const archivos = [];
    const recorrer = (carpeta) => {
      for (const entrada of fs.readdirSync(carpeta, { withFileTypes: true })) {
        const ruta = path.join(carpeta, entrada.name);
        if (entrada.isDirectory()) recorrer(ruta);
        else if (entrada.name.endsWith('.js')) archivos.push({ ruta: path.relative(RAIZ, ruta), texto: fs.readFileSync(ruta, 'utf8') });
      }
    };
    recorrer(path.join(RAIZ, 'src'));
    archivos.push({ ruta: 'app.js', texto: fs.readFileSync(path.join(RAIZ, 'app.js'), 'utf8') });
    const definicionDe = (modulo) => archivos.find((archivo) => new RegExp(`window\\.${modulo}\\s*=`).test(archivo.texto));
    resultado.clasificacion = clasificar(resultado.nunca, archivos, definicionDe);
    fs.writeFileSync(path.resolve(RAIZ, guardado), JSON.stringify(resultado, null, 2));
    const { llamadaQueNoCorre, soloUsoInterno, nadieLaNombra } = resultado.clasificacion;
    console.log(`Reclasificado ${guardado}: ${llamadaQueNoCorre.length} con LLAMADA ESCRITA QUE NO CORRE · ${soloUsoInterno.length} de uso interno · ${nadieLaNombra.length} que nadie nombra`);
    for (const ficha of llamadaQueNoCorre) console.log(`  ${ficha.metodo.padEnd(56)} ← ${ficha.desde.join(', ')}`);
    process.exit(0);
  }
  const arnes = DIRECTO ? null : await abrir({ cache: false });
  const total = {};
  try {
    for (const genero of GENEROS) {
      const conteo = DIRECTO ? await conteoEnDirecto(genero)
        : JSON.parse((await arnes.grabar({ genero, numeroCancion: 1, compases: COMPASES, antesDeCargar: ANTES_DE_CARGAR, recoger: 'JSON.stringify(window.__conteoDeMetodos || {})' })).recogido || '{}');
      for (const [metodo, veces] of Object.entries(conteo)) {
        const ficha = total[metodo] || (total[metodo] = { veces: 0, generos: [] });
        ficha.veces += veces;
        if (veces > 0) ficha.generos.push(genero);
      }
      const mudos = Object.values(conteo).filter((veces) => veces === 0).length;
      console.log(`  ${genero.padEnd(12)} ${Object.keys(conteo).length} métodos espiados · ${mudos} sin ejecutar en esta canción`);
    }
  } finally {
    if (arnes) await arnes.cerrar?.();
  }
  const nunca = Object.entries(total).filter(([, ficha]) => ficha.veces === 0).map(([metodo]) => metodo).sort();
  // CLASIFICAR CON EL CÓDIGO: un método exportado que su módulo usa por dentro (sin pasar por window) sale a 0 aunque
  // corra. Lo que se busca es el caso de la deriva: OTRO archivo lo nombra junto a su módulo y aun así no corre.
  const archivos = [];
  const recorrer = (carpeta) => {
    for (const entrada of fs.readdirSync(carpeta, { withFileTypes: true })) {
      const ruta = path.join(carpeta, entrada.name);
      if (entrada.isDirectory()) recorrer(ruta);
      else if (entrada.name.endsWith('.js')) archivos.push({ ruta: path.relative(RAIZ, ruta), texto: fs.readFileSync(ruta, 'utf8') });
    }
  };
  recorrer(path.join(RAIZ, 'src'));
  archivos.push({ ruta: 'app.js', texto: fs.readFileSync(path.join(RAIZ, 'app.js'), 'utf8') });
  const definicionDe = (modulo) => archivos.find((archivo) => new RegExp(`window\\.${modulo}\\s*=`).test(archivo.texto));
  const clasificacion = clasificar(nunca, archivos, definicionDe);
  const porModulo = {};
  for (const metodo of nunca) { const [modulo, clave] = metodo.split('.'); (porModulo[modulo] = porModulo[modulo] || []).push(clave); }
  // Módulos con TODOS sus métodos sin ejecutar: los más sospechosos (un módulo entero que no suena).
  const metodosPorModulo = {};
  for (const metodo of Object.keys(total)) { const modulo = metodo.split('.')[0]; metodosPorModulo[modulo] = (metodosPorModulo[modulo] || 0) + 1; }
  const enteros = Object.keys(porModulo).filter((modulo) => porModulo[modulo].length === metodosPorModulo[modulo]).sort();
  const salida = path.join(RAIZ, 'reportes', 'eval', `metodos-que-no-suenan${DIRECTO ? '-directo' : ''}.json`);
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  fs.writeFileSync(salida, JSON.stringify({ fecha: new Date().toISOString(), generos: GENEROS, compases: COMPASES, total, nunca, porModulo, enteros, clasificacion }, null, 2));
  console.log(`\nMÉTODOS QUE NO SUENAN · ${DIRECTO ? `directo, ${SEGUNDOS} s` : 'arnés'} · ${GENEROS.length} géneros × ${COMPASES} compases · ${Object.keys(total).length} métodos espiados · ${nunca.length} sin ejecutar en ninguno`);
  console.log(`Módulos ENTEROS sin ejecutar (${enteros.length}): ${enteros.join(', ') || '—'}`);
  console.log(`Clasificados con el código: ${clasificacion.llamadaQueNoCorre.length} con LLAMADA ESCRITA QUE NO CORRE · ${clasificacion.soloUsoInterno.length} de uso interno (no medible así) · ${clasificacion.nadieLaNombra.length} que nadie nombra (check:mudas)`);
  console.log('LLAMADA ESCRITA QUE NO CORRE (los candidatos de verdad: otro archivo lo nombra y no se ejecutó en ningún género):');
  for (const ficha of clasificacion.llamadaQueNoCorre) console.log(`  ${ficha.metodo.padEnd(56)} ← ${ficha.desde.join(', ')}`);
  console.log(`→ ${path.relative(RAIZ, salida)}`);
  process.exit(0);
})();

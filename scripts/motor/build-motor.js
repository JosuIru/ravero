#!/usr/bin/env node
/**
 * BUNDLE DEL MOTOR POR PERFIL (fase A2 del plan docs/PLAN-MOTOR-LIBRERIA-2026-09-16.md).
 *
 * Lee la MISMA lista ordenada de scripts que genera index.html (scripts/script-manifest.json),
 * le quita las carpetas que son interfaz y no motor (perfil `motor`), y escribe:
 *   dist/motor/motor.html      página mínima que carga los scripts del perfil uno a uno (con
 *                              <base href="/">, se sirve desde la raíz del repo: para medir)
 *   dist/motor/ravero-motor.js concatenación plana de esos mismos scripts, en el mismo orden,
 *                              para una WebView o un <script> único (app.js al final, aparte,
 *                              por el TDZ que explica scripts/build-web-bundle.js)
 *   dist/motor/perfil-motor.json  la lista exacta, para el guardián de tamaño del bundle
 *
 * No hay segunda lista que mantener: el bundle es un FILTRO del manifest. Si un archivo nuevo
 * del compositor entra en el manifest, entra aquí.
 *
 * Vara: `node scripts/eval/check-motor.js --completa --pagina=dist/motor/motor.html` debe dar el
 * MISMO hash que con index.html. Si no, el perfil dejó fuera algo que el compositor lee.
 *
 * Uso: node scripts/motor/build-motor.js [--perfil=motor] [--concatenar]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const manifest = require(path.join(repo, 'scripts/script-manifest.json'));

const { PERFILES, rutasDelPerfil } = require('./perfiles-motor');   // compartido con check:motorpuro

function argVal(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const nombrePerfil = argVal('perfil', 'motor');
const perfil = PERFILES[nombrePerfil];
if (!perfil) { console.error(`perfil desconocido: ${nombrePerfil}`); process.exit(2); }

const todos = manifest.filter((entrada) => entrada && !entrada.startsWith('//')).map((e) => e.replace(/^module:/, ''));
// MOTOR_MANTENER='a.js,b.js' (env): archivos excluidos por el perfil que se dejan DENTRO esta vez.
// Para bisecar una tanda cuando la vara app-vs-bundle señala un género: se parte la lista en dos.
const mantener = new Set(String(process.env.MOTOR_MANTENER || '').split(',').map((s) => s.trim()).filter(Boolean));
const dentro = rutasDelPerfil(perfil, manifest, mantener);
const fuera = todos.filter((ruta) => !dentro.includes(ruta));

const salida = path.join(repo, 'dist', 'motor');
fs.mkdirSync(salida, { recursive: true });

// ACOPLAMIENTO INTERFAZ→MOTOR, medido: nombres definidos SOLO en archivos excluidos y llamados a
// pelo desde archivos incluidos (`showToast`, `refreshClipButtons`, `hideWorkspaceWelcomePanel`…).
// Sin ellos, el bootstrap lanza ReferenceError dentro de un try/catch y compone a medias en
// silencio. Aquí se generan STUBS que no hacen nada (o devuelven el valor neutro de la tabla) y
// se cargan ANTES que todo. La lista es la vara B1 del plan: cada nombre que desaparezca de
// acoplamiento.json es un archivo del compositor que dejó de saber que hay una pantalla.
// Fuera cuentan también SOLO las definiciones globales (columna 0 o `window.X =`): una `const value`
// sangrada dentro de una IIFE de la interfaz es local, y contarla llenaba la lista de 1.000 stubs
// con nombres genéricos (`value`, `mode`, `name`, `build`…) que no representan nada.
const defGlobalRe = /^(?:function\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=|\s*window\.([A-Za-z_$][\w$]*)\s*=)/gm;
const definidosFuera = nombresDefinidosGlobales(fuera);
// Dentro solo cuentan las definiciones GLOBALES: `window.X =` (con cualquier sangría) o una
// declaración en la columna 0. Un `const X = window.X || (() => …)` sangrado dentro de una IIFE
// es un ALIAS local que se evalúa en tiempo de carga (cuando X aún no existe) y NO define nada:
// fue justo el caso de nudgeRangeValueWithInput, que se colaba como "ya definida".
function nombresDefinidosGlobales(rutas) {
  const nombres = new Map();
  for (const ruta of rutas) {
    const codigo = fs.readFileSync(path.join(repo, ruta), 'utf8');
    let m; while ((m = defGlobalRe.exec(codigo))) { const n = m[1] || m[2] || m[3]; if (!nombres.has(n)) nombres.set(n, new Set()); nombres.get(n).add(ruta); }
  }
  return nombres;
}
const definidosDentro = nombresDefinidosGlobales(dentro);
const soloFuera = [...definidosFuera.keys()].filter((n) => !definidosDentro.has(n) && n.length > 3);
const acoplamiento = {};
for (const ruta of dentro) {
  const codigo = fs.readFileSync(path.join(repo, ruta), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const nombre of soloFuera) {
    // Referencia A PELO: llamada `nombre(` o uso como valor (callback, `setTimeout(nombre)`),
    // sin guarda `typeof nombre`. Con guarda no hace falta stub: la rama alternativa ya existe.
    const referencia = new RegExp(`(?<![\\w$.])(?:window\\.)?${nombre.replace(/\$/g, '\\$')}(?![\\w$])`);
    const guarda = new RegExp(`typeof\\s+(?:window\\.)?${nombre.replace(/\$/g, '\\$')}(?![\\w$])`);
    if (referencia.test(codigo) && !guarda.test(codigo)) {
      if (!acoplamiento[nombre]) acoplamiento[nombre] = { definidoEn: [...definidosFuera.get(nombre)], llamadoDesde: [] };
      acoplamiento[nombre].llamadoDesde.push(ruta);
    }
  }
}
// Stubs que NO pueden devolver undefined: predicados que el motor usa para decidir. Valor neutro =
// "no hay pantalla". Cualquier otro nombre → función vacía.
const VALOR_NEUTRO = {
  isPanelPopoutWindow: 'false', isPanelUiSurfaceVisible: 'false', isWorkspacePanelOutOfView: 'true',
  isTrackInWorkspace: 'true', isMobileFastActive: 'false', isUiSurfaceRenderable: 'false',
  getAutoDjRiffIntensityLabel: '""', getBarBeatPosition: '{ bar: 0, beat: 0 }', gradient: 'null',
};
const datosFuera = soloFuera.filter((n) => /^[A-Z][A-Z0-9_]{3,}$/.test(n));
const datosLeidos = {};
for (const ruta of dentro) {
  const codigo = fs.readFileSync(path.join(repo, ruta), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const nombre of datosFuera) {
    if (new RegExp(`(?<![\\w$.])${nombre}(?![\\w$])`).test(codigo) && !new RegExp(`typeof\\s+(?:window\\.)?${nombre}\\b`).test(codigo)) {
      if (!datosLeidos[nombre]) datosLeidos[nombre] = { definidoEn: [...definidosFuera.get(nombre)], leidoDesde: [] };
      datosLeidos[nombre].leidoDesde.push(ruta);
    }
  }
}
// Sin stubs para nombres con pinta de CONSTANTE (MAYÚSCULAS): son tablas o knobs, y una función
// en su lugar cambia ramas `typeof X === 'object'`. Se informan como datos, no se fingen.
// Sin stubs para NAMESPACES (`window.X = {…}` u `Object.freeze({…})` fuera del perfil): un stub función
// deja `window.X` verdadero y `X.metodo` indefinido, así que la guarda `if (window.X)` del llamador PASA y
// la llamada revienta en cada canción (VidaDePalimpsesto.aplicar en Node y en el bundle, 2026-09-17).
// Sin stub, la guarda hace su trabajo y la rama alternativa existe.
const namespacesFuera = new Set();
for (const ruta of fuera) {
  const codigo = fs.readFileSync(path.join(repo, ruta), 'utf8');
  for (const coincidencia of codigo.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=\s*(?:Object\.freeze\()?\{/g)) namespacesFuera.add(coincidencia[1]);
}
const nombresStub = Object.keys(acoplamiento).filter((n) => !/^[A-Z][A-Z0-9_]+$/.test(n) && !namespacesFuera.has(n)).sort();
const stubs = `// GENERADO por scripts/motor/build-motor.js — stubs de interfaz para el perfil "${nombrePerfil}". No editar.
// ${nombresStub.length} nombres de interfaz que el compositor llama a pelo (ver acoplamiento.json).
(function () {
  'use strict';
${nombresStub.map((n) => `  if (typeof window.${n} !== 'function') window.${n} = function stub_${n}() { return ${VALOR_NEUTRO[n] || 'undefined'}; };`).join('\n')}
})();
`;
fs.writeFileSync(path.join(salida, 'stubs-interfaz.js'), stubs);
fs.writeFileSync(path.join(salida, 'acoplamiento.json'), JSON.stringify({ funcionesLlamadas: acoplamiento, datosLeidosSinGuarda: datosLeidos }, null, 1));

// La página del motor lleva el MISMO cuerpo HTML que index.html, inerte: el compositor lee 226
// ids del DOM (harmonyScale, harmonyKey, tempo, sidechain…) como valores de entrada, y sin ellos
// compone otra cosa (medido: bajo en 41 en vez de 36 desde el compás 0). Es la fase A: la lista de
// esos ids es la especificación del shim de la fase A3, que sustituirá este cuerpo por uno mínimo.
const indexHtml = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');

// DOM MÍNIMO (fase A3, primera forma). El compositor lee ~480 ids del DOM como ENTRADAS
// (harmonyScale, tempo, sidechain…). En vez de arrastrar el cuerpo entero de index.html, se
// extraen SOLO esos elementos con sus atributos y, en <select>/<textarea>, su contenido (las
// opciones son los valores). Todo lo demás se queda fuera. Cualquier lectura de un id que no
// esté aquí devuelve null: si eso cambia la huella, la vara lo dirá y el id se añade al censo.
// La extracción usa Chrome (el mismo puppeteer de las varas) y se cachea en dist/motor/dom-minimo.html;
// `--dom-completo` vuelve al cuerpo entero para hacer A/B.
function idsLeidosPorElPerfil() {
  const ids = new Set();
  for (const ruta of dentro) {
    const codigo = fs.readFileSync(path.join(repo, ruta), 'utf8').replace(/\/\/.*$/gm, '');
    for (const m of codigo.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)) ids.add(m[1]);
    for (const m of codigo.matchAll(/querySelector(?:All)?\(\s*['"]#([A-Za-z_][\w-]*)['"]\s*\)/g)) ids.add(m[1]);
  }
  return [...ids].sort();
}
// PACIENCIA CON EL FRENO (2026-12-26): el freno de pruebas congela este Chrome por calor o porque suena música, y el reloj de la
// espera sigue corriendo: dos publicaciones se cayeron así (30 s para arrancar, 60 s para cargar) sin que nada fallara.
const ESPERA_MAXIMA_DE_CHROME_MS = 10 * 60 * 1000;
async function extraerDomMinimo(ids) {
  const puppeteer = require('puppeteer-core');
  const { spawn } = require('child_process');
  const puerto = 8177;
  const server = spawn('python3', ['-m', 'http.server', String(puerto)], { cwd: repo, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', timeout: ESPERA_MAXIMA_DE_CHROME_MS, protocolTimeout: ESPERA_MAXIMA_DE_CHROME_MS, args: ['--no-sandbox', '--mute-audio', '--use-fake-device-for-media-stream'] });
  try {
    const page = await browser.newPage();
    // Solo el HTML: sin scripts, para leer los valores POR DEFECTO del documento, no los que la
    // interfaz escriba al arrancar (eso es justo lo que se quiere dejar fuera).
    await page.setRequestInterception(true);
    page.on('request', (req) => (req.resourceType() === 'script' ? req.abort() : req.continue()));
    await page.goto(`http://localhost:${puerto}/index.html`, { waitUntil: 'domcontentloaded', timeout: ESPERA_MAXIMA_DE_CHROME_MS });
    return await page.evaluate((lista) => {
      const CON_CONTENIDO = new Set(['SELECT', 'TEXTAREA', 'DATALIST', 'OPTGROUP']);
      const trozos = []; const faltan = [];
      for (const id of lista) {
        const el = document.getElementById(id);
        if (!el) { faltan.push(id); continue; }
        const copia = el.cloneNode(CON_CONTENIDO.has(el.tagName));
        if (!CON_CONTENIDO.has(el.tagName)) copia.textContent = '';
        trozos.push(copia.outerHTML);
      }
      return { html: trozos.join('\n'), faltan };
    }, ids);
  } finally {
    await browser.close();
    server.kill('SIGTERM');
  }
}
const inicioBloque = indexHtml.indexOf('<!-- BEGIN SCRIPTS GENERADOS');
const finBloque = indexHtml.indexOf('<!-- END SCRIPTS GENERADOS -->');
if (inicioBloque < 0 || finBloque < 0) { console.error('index.html sin marcadores del bloque de scripts'); process.exit(1); }
const bloqueMotor = `<!-- BLOQUE DE SCRIPTS DEL MOTOR (perfil ${nombrePerfil}) — generado por scripts/motor/build-motor.js -->
    <script src="dist/motor/stubs-interfaz.js"></script>
${dentro.map((ruta) => `    <script src="${ruta}"></script>`).join('\n')}
    `;
const DOM_COMPLETO = process.argv.includes('--dom-completo');
async function construirPaginas() {
  let cuerpo;
  if (DOM_COMPLETO) {
    cuerpo = indexHtml.slice(0, inicioBloque) + bloqueMotor + indexHtml.slice(finBloque);
  } else {
    const ids = idsLeidosPorElPerfil();
    const rutaCache = path.join(salida, 'dom-minimo.html');
    let extraido;
    if (process.argv.includes('--sin-chrome') && fs.existsSync(rutaCache)) {
      extraido = { html: fs.readFileSync(rutaCache, 'utf8'), faltan: [] };
    } else {
      extraido = await extraerDomMinimo(ids);
      fs.writeFileSync(rutaCache, extraido.html);
      fs.writeFileSync(path.join(salida, 'dom-minimo-ids.json'), JSON.stringify({ ids, sinElemento: extraido.faltan }, null, 1));
      console.log(`DOM mínimo: ${ids.length} ids leídos, ${ids.length - extraido.faltan.length} elementos extraídos, ${extraido.faltan.length} sin elemento en index.html`);
    }
    const cabecera = indexHtml.slice(0, indexHtml.search(/<body[^>]*>/i));
    cuerpo = `${cabecera}<body>
<!-- DOM MÍNIMO: solo los elementos que el compositor lee, con sus valores por defecto. Generado; no editar. -->
<div id="dom-minimo-del-motor" translate="no" hidden>
${extraido.html}
</div>
${bloqueMotor}
</body></html>
`;
  }
  let html = cuerpo;
  html = html.replace(/<head>/i, '<head><base href="/"><!-- página del motor: generada, no editar -->');
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>Ravero · motor (${nombrePerfil})</title>`);
  return html;
}
(async () => {
const html = await construirPaginas();
fs.writeFileSync(path.join(salida, DOM_COMPLETO ? 'motor-completo.html' : 'motor.html'), html);

// COMPOSER (P1): la misma página del motor con el cuerpo de la app OCULTO (sigue ahí: el
// compositor lee sus 226 ids) y un panel propio encima. El azar de carga y los ids van
// sembrados desde el primer byte para que la misma semilla dé la misma canción entre visitas;
// los relojes NO se congelan (la página es interactiva y el envío MIDI necesita tiempo real):
// Motor.componer instala su reloj virtual mientras compone.
const siembraDeCarga = `<script>
(function () {
  // ALMACENAMIENTO AISLADO. La app guarda en localStorage su arrangement, su banco de patrones,
  // el contador de canción, el modo simple… y esta página comparte origen con ella (mismo
  // servidor). Heredarlo cambiaba la canción y hasta la longitud del arrangement (cazado el
  // 2026-09-16). El compositor es otro producto: arranca limpio, en memoria, y no escribe nada.
  try {
    const memoria = new Map();
    const almacen = {
      get length() { return memoria.size; },
      key: (i) => Array.from(memoria.keys())[i] ?? null,
      getItem: (k) => (memoria.has(String(k)) ? memoria.get(String(k)) : null),
      setItem: (k, v) => { memoria.set(String(k), String(v)); },
      removeItem: (k) => { memoria.delete(String(k)); },
      clear: () => { memoria.clear(); },
    };
    Object.defineProperty(window, 'localStorage', { value: almacen, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: almacen, configurable: true });
  } catch (_e) { /* si no se puede, la app hereda su estado */ }
  let estadoAzar = 0x9E3779B9;
  Math.random = function azarDeCargaSembrado() {
    estadoAzar |= 0; estadoAzar = (estadoAzar + 0x6D2B79F5) | 0;
    let t = Math.imul(estadoAzar ^ (estadoAzar >>> 15), 1 | estadoAzar);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  if (window.crypto) {
    let contadorDeIds = 0;
    const uuidDeterminista = () => { contadorDeIds += 1; return '00000000-0000-4000-8000-' + contadorDeIds.toString(16).padStart(12, '0'); };
    try { window.crypto.randomUUID = uuidDeterminista; } catch (_e) { try { Object.defineProperty(window.crypto, 'randomUUID', { value: uuidDeterminista, configurable: true }); } catch (_e2) { /* seguir */ } }
  }
  window.LEARNED_GROOVE_ENABLED = false;
  window.LEARNED_PROGRESSIONS_SEED = 20260916;
})();
</script>`;
const panel = `
<style>
  body > :not(#ravero-composer):not(#rv-menu) { display: none !important; }
  #ravero-composer { display: block !important; font: 15px/1.45 system-ui, sans-serif; color: #e8e8ec; background: #15161a; min-height: 100vh; margin: 0; padding: 28px 20px; box-sizing: border-box; }
  #ravero-composer h1 { font-size: 22px; margin: 0 0 4px; letter-spacing: .02em; }
  #ravero-composer p.sub { margin: 0 0 22px; color: #9a9ba6; }
  #ravero-composer .fila { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: end; margin-bottom: 14px; }
  #ravero-composer label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: #b9bac4; }
  #ravero-composer select, #ravero-composer input { font: inherit; padding: 8px 10px; border-radius: 8px; border: 1px solid #33353d; background: #1f2026; color: #fff; min-width: 120px; }
  #ravero-composer button { font: inherit; padding: 9px 16px; border-radius: 8px; border: 1px solid #3a3c46; background: #262833; color: #fff; cursor: pointer; }
  #ravero-composer button.principal { background: #4c6fff; border-color: #4c6fff; }
  #ravero-composer button:disabled { opacity: .45; cursor: default; }
  #ravero-composer pre { white-space: pre-wrap; background: #1a1b20; border: 1px solid #2b2d35; border-radius: 10px; padding: 12px 14px; min-height: 64px; margin: 8px 0 0; font-size: 13.5px; }
  #ravero-composer .estado { color: #9fe3b0; font-size: 13px; min-height: 18px; }
  #ravero-composer .nota { color: #8a8b95; font-size: 12.5px; margin-top: 18px; max-width: 720px; }
</style>
<section id="ravero-composer">
  <h1>Ravero Composer</h1>
  <p class="sub">Compone una canción entera y mándala a tu DAW por MIDI, o descárgala. Sin nube, sin cuenta.</p>
  <div class="fila">
    <label>Género <select id="rcGenero"></select></label>
    <label>Cara <select id="rcCara"><option value="">cara: auto (sorteo)</option></select></label>
    <label>Semilla <span style="display:flex;gap:6px"><input id="rcSemilla" type="text" inputmode="numeric" placeholder="vacío = se sortea" style="min-width:140px"><button id="rcAzar" type="button" title="Semilla al azar">🎲</button></span></label>
    <label>Compases <input id="rcCompases" type="number" min="4" max="256" step="4" value="64" style="min-width:90px"></label>
    <button id="rcComponer" class="principal" type="button">Componer</button>
    <button id="rcEscuchar" type="button" disabled>▶ Escuchar</button>
    <button id="rcParar" type="button">■ Parar</button>
  </div>
  <div class="fila">
    <label>Salida MIDI <select id="rcPuerto"><option value="">— buscando puertos —</option></select></label>
    <button id="rcEnviar" type="button" disabled>Enviar por MIDI</button>
    <button id="rcWav" type="button" disabled>Descargar .wav</button>
    <button id="rcDescargar" type="button" disabled>Descargar .mid</button>
  </div>
  <div id="rcEstado" class="estado"></div>
  <pre id="rcResumen" translate="no">—</pre>
  <p class="nota"><b>Escuchar</b> toca la canción con los instrumentos de Ravero aquí mismo; <b>.wav</b> la renderiza con esos mismos instrumentos (tarda unos segundos). El <b>.mid</b> es solo la partitura: para oírlo hace falta un sintetizador o un DAW. La salida MIDI usa Web MIDI: crea un puerto virtual (loopMIDI en Windows, IAC en macOS, <code>snd-virmidi</code> o un puerto de tu DAW en Linux) y elígelo aquí; en el DAW arma pistas que escuchen ese puerto. La misma semilla, género y compases dan la misma canción. El archivo .mid es formato 1, PPQ 480, batería en el canal 10.</p>
</section>
`;
let composer = html
  .replace(/<head><base href="\/">/, `<head><base href="/">${siembraDeCarga}`)
  .replace(/<title>[^<]*<\/title>/i, '<title>Ravero Composer</title>').replace('data-textos="app web"', 'data-textos="web aprender"')
  .replace(/<body([^>]*)>/i, (m) => `${m}\n${panel}`);
fs.writeFileSync(path.join(salida, 'composer.html'), composer);
// TONOS (2026-09-24): la misma página del motor con otro panel — tonos de llamada, avisos y
// alarmas compuestos y grabados en el navegador (lógica en src/motor/tonos-ui.js, panel en
// scripts/motor/tonos-panel.html). Misma siembra de carga y mismo almacenamiento aislado que el
// Composer: no hereda el estado de la app aunque comparta servidor.
const cabeceraDeTonos = '<title>Tonos para tu móvil · Ravero</title>'
  + '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
  + '<meta name="description" content="Crea tonos de llamada, avisos y alarmas que no tiene nadie más.">'
  + '<meta property="og:title" content="Tonos para tu móvil · Ravero">'
  + '<meta property="og:description" content="Crea tonos de llamada, avisos y alarmas que no tiene nadie más.">'
  + `<meta property="og:image" content="${require('../build/url-publica.js').URL_PUBLICA}assets/brand/captura-hub.png">`
  // Fuente SIN bloquear: si no ha llegado, se pinta con la del sistema y cambia al llegar. Se sirve desde
  // Ravero (assets/fonts/), no desde Google Fonts: pedirla allí le enviaba la IP de cada visitante.
  + '<link rel="preload" as="style" href="assets/fonts/tipografias.css" onload="this.rel=\'stylesheet\'">';
const panelDeTonos = fs.readFileSync(path.join(repo, 'scripts', 'motor', 'tonos-panel.html'), 'utf8');
// LAS BASES Y LA REGLA DE CORTE VAN DENTRO DEL HTML (2026-09-25): el camino instantáneo (cortar un
// tono de una canción base pregrabada, scripts/build/render-bases-tonos.js) no debe esperar a nada.
// Pedir el índice con fetch no servía en el móvil: la respuesta no se procesaba hasta que el
// teléfono terminaba de ejecutar los 5,8 MB del motor (catálogo visible a 6,8 s con CPU ×4).
const rutaIndiceBases = path.join(repo, 'assets', 'tonos', 'bases', 'index.json');
const indiceTonosIncrustado = (fs.existsSync(rutaIndiceBases)
  ? `<script>window.__BASES_TONOS__ = ${JSON.stringify(JSON.parse(fs.readFileSync(rutaIndiceBases, 'utf8'))).replace(/</g, '\\u003c')};</script>\n`
  : '') + `<script>\n${fs.readFileSync(path.join(repo, 'tonos-forma.js'), 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
// FUERA LAS HOJAS DE ESTILO DE LA APP (2026-09-25): 30 CSS de la mesa + su Google Fonts en la
// cabecera, y el panel de tonos no usa ninguna (lleva su estilo y oculta el resto del cuerpo). Un
// <script> en línea espera a que carguen todas las hojas anteriores: con 4G, el catálogo seguía
// saliendo a los 7 s aunque ya iba dentro del HTML.
const sinHojasDeLaApp = (pagina) => pagina
  .replace(/<link rel="stylesheet" href="styles[^"]*"[^>]*>\s*/g, '')
  .replace(/<link\s+href="https:\/\/fonts\.googleapis\.com\/css2[^"]*"\s+rel="stylesheet"\s*\/?>\s*/g, '');
const tonos = sinHojasDeLaApp(html)
  .replace(/<head><base href="\/">/, `<head><base href="/">${siembraDeCarga}`)
  .replace(/<title>[^<]*<\/title>/i, cabeceraDeTonos).replace('data-textos="app web"', 'data-textos="web aprender"')
  .replace(/<body([^>]*)>/i, (m) => `${m}\n${indiceTonosIncrustado}${panelDeTonos}`);
fs.writeFileSync(path.join(salida, 'tonos.html'), tonos);
// El dispositivo de Max for Live (P2): un patch de texto que carga composer.html en un jweb y saca
// las notas por midiout con el reloj de Max. Se copia tal cual; el .amxd lo guarda Max desde él.
try { fs.copyFileSync(path.join(repo, 'scripts', 'motor', 'm4l', 'Ravero Composer.maxpat'), path.join(salida, 'Ravero Composer.maxpat')); } catch (error) { console.warn('sin maxpat:', error.message); }

fs.writeFileSync(path.join(salida, 'perfil-motor.json'), JSON.stringify({ perfil: nombrePerfil, dentro, fuera }, null, 1));

let lineas = 0;
if (process.argv.includes('--concatenar')) {
  const partes = [`\n;/* ===== stubs de interfaz ===== */\n${stubs}\n;`];
  for (const ruta of dentro) {
    const codigo = fs.readFileSync(path.join(repo, ruta), 'utf8');
    lineas += codigo.split('\n').length;
    partes.push(`\n;/* ===== ${ruta} ===== */\n${codigo}\n;`);
  }
  fs.writeFileSync(path.join(salida, 'ravero-motor.js'), partes.join(''));
  // --web: el Composer en web-deploy/ (lo que el usuario sube a gailu.net), en la RAÍZ, junto a
  // index.html, para que `assets/…`, `audio-worklet/…` y los modelos resuelvan igual que en la app
  // esté donde esté servida la carpeta. El motor va en CHUNKS de 40 scripts, como los bundles de
  // la web (build-web-bundle.js): un único archivo rompe por TDZ (una `const` global declarada
  // en un script posterior entra en TDZ desde el inicio y el primer `typeof` lanza:
  // "Cannot access 'DEBUG_LOGGING' before initialization", medido). Minificado SOLO de
  // espacios y sintaxis, nunca identificadores (globals compartidos entre chunks).
  if (process.argv.includes('--web')) {
    const carpetaWeb = path.join(repo, 'web-deploy');
    const carpetaMotorWeb = path.join(carpetaWeb, 'motor');
    fs.rmSync(carpetaMotorWeb, { recursive: true, force: true });
    fs.mkdirSync(carpetaMotorWeb, { recursive: true });
    let esbuild = null;
    try { esbuild = require('esbuild'); } catch (_e) { console.warn('esbuild no disponible: chunks del motor sin minificar'); }
    const minificar = (codigo, nombre) => {
      if (!esbuild) return codigo;
      try { return esbuild.transformSync(codigo, { minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false, target: 'es2018' }).code; } catch (error) { console.warn(`  minify falló en ${nombre}: ${error.message.split('\n')[0]}`); return codigo; }
    };
    const TAMANO_CHUNK = 40;
    const restantes = dentro.filter((ruta) => ruta !== 'app.js');
    const grupos = [['dist/motor/stubs-interfaz.js']];
    for (let i = 0; i < restantes.length; i += TAMANO_CHUNK) grupos.push(restantes.slice(i, i + TAMANO_CHUNK));
    if (dentro.includes('app.js')) grupos.push(['app.js']);
    const sello = Date.now();
    const nombres = [];
    let bytes = 0;
    grupos.forEach((grupo, indice) => {
      const nombre = `motor-${String(indice).padStart(3, '0')}.js`;
      let codigo = `/* MOTOR chunk ${indice} — generado por build-motor.js --web, NO editar */\n`;
      for (const ruta of grupo) codigo += `\n;/* ===== ${ruta} ===== */\n${ruta === 'dist/motor/stubs-interfaz.js' ? stubs : fs.readFileSync(path.join(repo, ruta), 'utf8')}\n;`;
      const salidaChunk = minificar(codigo, nombre);
      bytes += salidaChunk.length;
      fs.writeFileSync(path.join(carpetaMotorWeb, nombre), salidaChunk);
      nombres.push(nombre);
    });
    try { fs.copyFileSync(path.join(repo, 'scripts', 'motor', 'm4l', 'Ravero Composer.maxpat'), path.join(carpetaMotorWeb, 'Ravero Composer.maxpat')); } catch (_e) { /* sin maxpat */ }
    // El menú común de la web (menu-ravero.js): solo en la versión desplegada, que es una página
    // del sitio; en Max for Live y en el escritorio el propio menú se aparta.
    const MENU_DEL_SITIO = `<script src="menu-ravero.js?v=${sello}" defer></script>\n`;
    const sinScriptsDelMotor = (pagina) => pagina
      .replace(/<base href="\/">/, '')
      .replace(/<script src="[^"]*"[^>]*><\/script>\s*/g, '')
      .replace(/<\/title>/i, `</title>\n<script src="idioma-ravero.js?v=${sello}" data-textos="web aprender"></script>`);
    const { conUrlPublica } = require('../build/url-publica.js');
    const { conCanonical } = require('../build/buscadores.js');
    const rutasDeTrozos = nombres.map((n) => `motor/${n}?v=${sello}`);
    fs.writeFileSync(path.join(carpetaWeb, 'composer.html'), conCanonical(conUrlPublica(sinScriptsDelMotor(composer)), 'composer.html')
      .replace(/<\/body>/i, `${rutasDeTrozos.map((ruta) => `<script src="${ruta}"></script>`).join('\n')}\n${MENU_DEL_SITIO}</body>`));
    // Tonos: el motor BAJO DEMANDA. El camino normal corta de bases pregrabadas y no lo necesita;
    // solo "Compón uno que no exista" lo pide (el panel inyecta estos trozos en orden al abrirla).
    fs.writeFileSync(path.join(carpetaWeb, 'tonos.html'), conCanonical(conUrlPublica(sinScriptsDelMotor(tonos)), 'tonos.html')
      .replace(/<\/body>/i, `<script>window.__TROZOS_DEL_MOTOR__ = ${JSON.stringify(rutasDeTrozos)};</script>\n${MENU_DEL_SITIO}</body>`));
    console.log(`web-deploy/composer.html + tonos.html + motor/ (${nombres.length} chunks, ${(bytes / 1048576).toFixed(1)} MB minificados)`);
  }
}
console.log(`perfil ${nombrePerfil}: ${dentro.length} scripts dentro, ${fuera.length} fuera, ${nombresStub.length} stubs de interfaz, ${Object.keys(datosLeidos).length} tablas de datos leídas desde fuera sin guarda (${Object.keys(datosLeidos).slice(0, 8).join(', ')})${lineas ? `, ${lineas} líneas concatenadas` : ''} → dist/motor/`);
})().catch((error) => { console.error('build-motor:', error.message); process.exit(1); });

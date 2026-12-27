#!/usr/bin/env node
/**
 * SUENA COMO ESTO — el corpus: una muestra de audio por CARA del motor (2026-10-08).
 * ============================================================================
 * «Pones un tema y el motor elige el género y la cara que más se le parecen». Para eso el oído
 * tiene que saber cómo suena CADA cara, no solo cada género: dentro de techno, dub-techno y
 * bunker no se parecen en nada. Este script hace dos cosas:
 *
 *   --catalogo   Carga la app UNA vez (sin renderizar) y apunta cada género con sus caras y la
 *                franja de BPM de cada una (la misma cuenta que aplicarTempoDeLaReceta).
 *                → reportes/oido/suena-como/catalogo.json
 *   --renderizar Recorre la cola de caras sin muestra y las renderiza DE UNA EN UNA con
 *                renderizar.js (desde el segundo 40, 20 s: fuera de la intro). Orden por
 *                RONDAS: primero la 1.ª cara de cada género, luego la 2.ª… — así una noche
 *                cortada ya deja todos los géneros con al menos una cara.
 *                Al acabar indexa con CLAP (suena-como.py motor).
 *
 * COSTE: ~150 s por cara y hay ~460 → unas 19 h de máquina. Por eso va de NOCHE y por tandas:
 *   · cada render coge el candado compartido (flock /run/user/1000/mesa-medida.lock) con
 *     nice 19 y dos núcleos — el barrido nocturno de las 03:30 usa el mismo;
 *   · no lanza nada por encima de 75 °C: espera hasta 20 min a que enfríe y, si no, SE PARA
 *     (lanzar igual llegó a medir a 93 °C el 10-08);
 *   · --hasta=HH:MM deja de lanzar renders nuevos a esa hora (por defecto 03:15, antes del barrido).
 * Al relanzar se salta lo hecho: el WAV en disco es el registro.
 *
 * Uso:
 *   node scripts/oido/suena-como-corpus.js --catalogo
 *   node scripts/oido/suena-como-corpus.js --renderizar [--hasta=03:15] [--maximo=N] [--generos=techno,house]
 *   node scripts/oido/suena-como-corpus.js --estado
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFileSync, spawnSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const CARPETA_SUENA_COMO = path.join(RAIZ, 'reportes', 'oido', 'suena-como');
const ARCHIVO_CATALOGO = path.join(CARPETA_SUENA_COMO, 'catalogo.json');
const ETIQUETA_CORPUS = 'suena-como-corpus';
const CARPETA_CORPUS = path.join(RAIZ, 'reportes', 'oido', 'wav', ETIQUETA_CORPUS);
// Renders limpios ya hechos que también valen de muestra (mismo tramo, cara apuntada en su json).
const CARPETAS_DE_MUESTRAS = [CARPETA_CORPUS, path.join(RAIZ, 'reportes', 'oido', 'wav', 'catalogo-vs-real')];
const SEMILLA_CORPUS = 11;
const DESDE_SEGUNDOS = 40;
const SEGUNDOS_GUARDADOS = 20;
const CANDADO = '/run/user/1000/mesa-medida.lock';
const TEMPERATURA_MAXIMA = 75;
const MINUTOS_MAXIMOS_ESPERANDO_FRIO = 20;
const PYTHON_DEL_OIDO = path.join(process.env.HOME, '.local/share/mesa-oido/.venv/bin/python');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}
const esperar = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));

function temperaturaDelPaquete() {
  try {
    const salida = execFileSync('sensors', { encoding: 'utf8' });
    const encontrada = salida.match(/Package id 0:\s*\+?([\d.]+)/);
    return encontrada ? Number(encontrada[1]) : null;
  } catch (error) { return null; }
}

async function esperarAQueEnfrie() {
  const limite = Date.now() + MINUTOS_MAXIMOS_ESPERANDO_FRIO * 60000;
  for (;;) {
    const temperatura = temperaturaDelPaquete();
    // Sin sensores no se sabe: se trata como caliente (mejor no medir que medir a 93 °C).
    if (temperatura !== null && temperatura < TEMPERATURA_MAXIMA) return temperatura;
    if (Date.now() > limite) return null;
    await esperar(20000);
  }
}

// ── CATÁLOGO ────────────────────────────────────────────────────────────────────────────────

function arrancarServidor() {
  const tipos = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
    '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
  return new Promise((resolver) => {
    const servidor = http.createServer((peticion, respuesta) => {
      let rutaRelativa = decodeURIComponent(peticion.url.split('?')[0]);
      if (rutaRelativa === '/') rutaRelativa = '/index.html';
      const fichero = path.join(RAIZ, rutaRelativa);
      if (!fichero.startsWith(RAIZ) || !fs.existsSync(fichero) || fs.statSync(fichero).isDirectory()) {
        respuesta.writeHead(404); respuesta.end('not found'); return;
      }
      respuesta.writeHead(200, { 'Content-Type': tipos[path.extname(fichero)] || 'application/octet-stream' });
      fs.createReadStream(fichero).pipe(respuesta);
    });
    servidor.listen(0, '127.0.0.1', () => resolver(servidor));
  });
}

async function construirCatalogo() {
  const puppeteer = require('puppeteer-core');
  const servidor = await arrancarServidor();
  const navegador = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    defaultViewport: { width: 1440, height: 900 }, args: ['--no-sandbox'] });
  try {
    const pagina = await navegador.newPage();
    await pagina.goto(`http://127.0.0.1:${servidor.address().port}/index.html`, { waitUntil: 'networkidle2', timeout: 120000 });
    await esperar(5000);
    const catalogo = await pagina.evaluate(() => {
      const generos = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) ? window.AUTO_COMPOSER_ALL_GENRES : [];
      const tablaTempos = typeof AUTO_COMPOSER_GENRE_TEMPOS !== 'undefined' ? AUTO_COMPOSER_GENRE_TEMPOS : {};
      const familias = (window.RecetasYPaletas && window.RecetasYPaletas.RECIPE_FAMILIES) || {};
      const familiaDe = (window.RecetasYPaletas && window.RecetasYPaletas.GENRE_RECIPE_FAMILY) || {};
      // Los géneros virtuales traen pool propio (ver poolDeCarasDelGeneroVivo): sus recetas no
      // están en la familia del padre.
      const poolPropio = { sueno: window.SUENO_RECIPES, orbita: window.ORBITA_RECIPES,
        'palimpsesto-hard': (familias.palimpsestoFamily || []).filter((receta) => receta.intencion === 'visceral') };
      const resultado = {};
      for (const genero of generos) {
        // Sin repetidas: recetasDelGenero('orbita') devolvía tres caras dos veces y se renderizaban dos veces.
        const nombres = [...new Set(typeof window.recetasDelGenero === 'function' ? window.recetasDelGenero(genero) : [])];
        const recetas = (Array.isArray(poolPropio[genero]) && poolPropio[genero].length) ? poolPropio[genero] : (familias[familiaDe[genero]] || []);
        const caras = nombres.map((nombre) => {
          const receta = recetas.find((candidata) => String(candidata.name || candidata.subgenre || '') === nombre) || {};
          // Misma cuenta que aplicarTempoDeLaReceta: la franja `bpm` de la receta es una fracción del
          // rango del género (con el rango propio de la receta si lo tiene).
          const tempos = (typeof window.rangoTempoDelGenero?.deLaReceta === 'function')
            ? window.rangoTempoDelGenero.deLaReceta(genero, receta)
            : tablaTempos[genero];
          let bpm = null;
          if (tempos && Number.isFinite(tempos.min) && Number.isFinite(tempos.max)) {
            const franja = Array.isArray(receta.bpm) ? receta.bpm : [0, 1];
            bpm = [Math.round(tempos.min + (tempos.max - tempos.min) * Number(franja[0])),
              Math.round(tempos.min + (tempos.max - tempos.min) * Number(franja[1]))];
          }
          return { cara: nombre, bpm, intencion: receta.intencion || null };
        });
        resultado[genero] = caras;
      }
      return resultado;
    });
    fs.mkdirSync(CARPETA_SUENA_COMO, { recursive: true });
    fs.writeFileSync(ARCHIVO_CATALOGO, JSON.stringify({ creado: new Date().toISOString(), generos: catalogo }, null, 1));
    const totalCaras = Object.values(catalogo).reduce((suma, caras) => suma + caras.length, 0);
    console.log(`  ✓ ${Object.keys(catalogo).length} géneros · ${totalCaras} caras → ${path.relative(RAIZ, ARCHIVO_CATALOGO)}`);
  } finally {
    await navegador.close();
    servidor.close();
  }
}

// ── COLA ────────────────────────────────────────────────────────────────────────────────────

function carasConMuestra() {
  const hechas = new Set();
  for (const carpeta of CARPETAS_DE_MUESTRAS) {
    if (!fs.existsSync(carpeta)) continue;
    for (const archivo of fs.readdirSync(carpeta)) {
      if (!archivo.endsWith('.json')) continue;
      try {
        const informe = JSON.parse(fs.readFileSync(path.join(carpeta, archivo), 'utf8'));
        const wav = path.join(carpeta, archivo.replace(/\.json$/, '.wav'));
        // Descartada (sonó otra cara u otro género, o falló el recorte): no vuelve a la cola cada noche — con la
        // semilla fija saldría igual. La cara pedida queda apuntada en `caraPedida`.
        if (informe.descartada) hechas.add(`${informe.generoPedido}/${informe.caraPedida || informe.cara}`);
        else if (informe.cara && fs.existsSync(wav)) hechas.add(`${informe.generoPedido}/${informe.cara}`);
      } catch (error) { /* json a medio escribir: esa cara se repite */ }
    }
  }
  return hechas;
}

// Los géneros virtuales se componen con el nombre de su padre (sueño y órbita son modos de ingravidez).
const PADRE_DEL_GENERO = { sueno: 'ingravidez', orbita: 'ingravidez', 'palimpsesto-hard': 'palimpsesto' };
function mismoGenero(pedido, compuesto) {
  if (!compuesto || compuesto === '?') return true;   // renders viejos sin el dato: no se acusa
  return compuesto === pedido || compuesto === PADRE_DEL_GENERO[pedido];
}

function leerCatalogo() {
  if (!fs.existsSync(ARCHIVO_CATALOGO)) {
    console.error('  Falta el catálogo: node scripts/oido/suena-como-corpus.js --catalogo');
    process.exit(2);
  }
  return JSON.parse(fs.readFileSync(ARCHIVO_CATALOGO, 'utf8')).generos;
}

// UNA POR GÉNERO, POR DEFECTO (2026-10-11): el corpus completo no hace falta —la validación no cambia con más caras
// (12 % con solo los géneros comprobables, con 29 o con 88) y cada noche calienta el portátil—: basta con que cada
// género tenga alguna muestra. La cola son solo los géneros SIN ninguna, una cara de cada uno; --todo vuelve al
// catálogo entero. Cuando no queda ninguno, el corpus está cerrado y se apaga el temporizador nocturno (abajo).
function colaPorRondas(catalogo, soloGeneros, catalogoEntero = false) {
  const hechas = carasConMuestra();
  const unaPorGenero = !catalogoEntero && !process.argv.includes('--todo');
  const generos = Object.keys(catalogo).filter((genero) => !soloGeneros.length || soloGeneros.includes(genero))
    .filter((genero) => !unaPorGenero || !catalogo[genero].some((entrada) => hechas.has(`${genero}/${entrada.cara}`)));
  const rondas = Math.max(0, ...generos.map((genero) => catalogo[genero].length));
  const cola = [];
  for (let ronda = 0; ronda < rondas; ronda += 1) {
    for (const genero of generos) {
      const entrada = catalogo[genero][ronda];
      if (entrada && !hechas.has(`${genero}/${entrada.cara}`)) cola.push({ genero, cara: entrada.cara });
    }
  }
  return { cola: unaPorGenero ? cola.filter((entrada, indice) => cola.findIndex((otra) => otra.genero === entrada.genero) === indice) : cola, hechas, generos };
}

function horaLimiteAbsoluta(horaTexto) {
  const [horas, minutos] = String(horaTexto).split(':').map(Number);
  const limite = new Date();
  limite.setHours(horas, minutos || 0, 0, 0);
  if (limite.getTime() <= Date.now()) limite.setDate(limite.getDate() + 1);
  return limite.getTime();
}

function indexarConClap() {
  console.log('  CLAP: indexando las muestras nuevas…');
  spawnSync('flock', [CANDADO, 'nice', '-n', '19', 'taskset', '-c', '0-1', PYTHON_DEL_OIDO,
    path.join(__dirname, 'suena-como.py'), 'motor'], { stdio: 'inherit', cwd: RAIZ });
}

async function renderizarCola() {
  const catalogo = leerCatalogo();
  const soloGeneros = String(valorDeArgumento('generos', '')).split(',').map((g) => g.trim()).filter(Boolean);
  // Sin --maximo no hay tope; --maximo=0 es un ensayo que no renderiza nada (antes `0 || Infinity` lo
  // convertía en «sin tope» y el ensayo del lanzador renderizó de día).
  const maximoPedido = valorDeArgumento('maximo', '');
  const maximo = maximoPedido === '' ? Infinity : Math.max(0, Number(maximoPedido) || 0);
  // DE DÍA, NO (10-09, revisión): sin --hasta, lanzado a media mañana, el límite de las 03:15 caía en la madrugada
  // SIGUIENTE — 17 h de renders de día. Sin --hasta explícito solo se renderiza de noche (22:00-08:00).
  const horaPedida = valorDeArgumento('hasta', '');
  const horaAhora = new Date().getHours();
  if (!horaPedida && horaAhora >= 8 && horaAhora < 22) {
    console.log('  ☀ es de día: sin --hasta=HH:MM no se renderiza (renders largos, solo de noche).');
    return;
  }
  const limite = horaLimiteAbsoluta(horaPedida || '03:15');
  const { cola } = colaPorRondas(catalogo, soloGeneros);
  // Sin nada que hacer en modo una-por-género, el corpus está CERRADO: se apaga el temporizador (aquí y no en el lanzador
  // de bash: bash lee el script mientras corre, y editarlo con la tanda en marcha la rompió la primera noche).
  if (!cola.length && !process.argv.includes('--todo')) {
    console.log('  ✓ todos los géneros tienen muestra: corpus cerrado.');
    const apagado = spawnSync('systemctl', ['--user', 'disable', '--now', 'mesa-suena-como.timer'], { encoding: 'utf8' });
    console.log(apagado.status === 0 ? '  temporizador nocturno apagado (mesa-suena-como.timer).' : `  no se pudo apagar el temporizador: ${apagado.stderr || apagado.error}`);
    return;
  }
  console.log(`SUENA COMO · corpus — ${cola.length} caras sin muestra · para a las ${new Date(limite).toTimeString().slice(0, 5)}`);
  // Un render tarda hasta ~6 min (dnb, industrial): no se empieza ninguno que no acabe antes del límite, y la hora
  // se mira DESPUÉS de esperar al frío (antes se miraba antes y la espera de 20 min lo llevaba más allá del límite,
  // donde el timeout del servicio lo mataba sin indexar).
  const MARGEN_DE_UN_RENDER_MS = 8 * 60000;
  const quedaTiempo = () => Date.now() + MARGEN_DE_UN_RENDER_MS < limite;
  let hechasAhora = 0;
  for (const { genero, cara } of cola) {
    if (hechasAhora >= maximo) break;
    if (!quedaTiempo()) { console.log('  ⏰ hora límite: se para (lo hecho queda).'); break; }
    const temperatura = await esperarAQueEnfrie();
    if (temperatura === null) { console.log(`  🌡 no baja de ${TEMPERATURA_MAXIMA} °C en ${MINUTOS_MAXIMOS_ESPERANDO_FRIO} min: se para.`); break; }
    if (!quedaTiempo()) { console.log('  ⏰ hora límite tras esperar al frío: se para (lo hecho queda).'); break; }
    process.stdout.write(`  [${hechasAhora + 1}] ${genero}/${cara} (${temperatura} °C) `);
    const inicio = Date.now();
    const resultado = spawnSync('flock', ['-w', '900', CANDADO, 'nice', '-n', '19', 'taskset', '-c', '0-1', process.execPath,
      path.join(__dirname, 'renderizar.js'), `--generos=${genero}`, `--cara=${cara}`, `--desde=${DESDE_SEGUNDOS}`,
      `--segundos=${SEGUNDOS_GUARDADOS}`, `--semilla=${SEMILLA_CORPUS}`, `--etiqueta=${ETIQUETA_CORPUS}`],
    { cwd: RAIZ, encoding: 'utf8' });
    const segundos = Math.round((Date.now() - inicio) / 1000);
    const wav = path.join(CARPETA_CORPUS, `${genero}-${cara}-s${SEMILLA_CORPUS}.wav`);
    if (resultado.status === 0 && fs.existsSync(wav)) {
      // El render avisa si la cara que sonó no es la pedida: ese WAV no vale como muestra de la cara.
      const rutaDelInforme = wav.replace(/\.wav$/, '.json');
      const informe = JSON.parse(fs.readFileSync(rutaDelInforme, 'utf8'));
      // No vale como muestra si sonó otra cara, si el export compuso OTRO género (renderizar.js lo apunta: el caso
      // de ambient del 09-10) o si falló el recorte (sería el WAV entero, intro incluida). Se marca en el json —así
      // no vuelve a la cola— y se aparta el WAV.
      const motivo = informe.cara !== cara ? `sonó la cara «${informe.cara}»`
        : !mismoGenero(genero, informe.generoCompuesto) ? `compuso «${informe.generoCompuesto}»`
          : informe.recorteFallido ? 'falló el recorte' : null;
      if (motivo) {
        console.log(`✗ ${motivo} (${segundos} s): descartada`);
        fs.writeFileSync(rutaDelInforme, JSON.stringify(Object.assign(informe, { descartada: motivo }), null, 1));
        fs.renameSync(wav, `${wav}.descartada`);
      } else {
        console.log(`✓ ${segundos} s`);
      }
    } else {
      console.log(`✗ falló (${segundos} s)`);
      if (resultado.stderr) console.log(String(resultado.stderr).split('\n').slice(-5).join('\n'));
    }
    hechasAhora += 1;
  }
  if (hechasAhora) indexarConClap();
}

function estado() {
  const catalogo = leerCatalogo();
  const { cola, hechas, generos } = colaPorRondas(catalogo, [], true);   // el recuento es del catálogo ENTERO, no de la cola
  const sinNinguna = generos.filter((genero) => !catalogo[genero].some((entrada) => hechas.has(`${genero}/${entrada.cara}`)));
  const total = generos.reduce((suma, genero) => suma + catalogo[genero].length, 0);
  console.log(`  ${total - cola.length}/${total} caras con muestra · ${generos.length - sinNinguna.length}/${generos.length} géneros con alguna`);
  if (sinNinguna.length) console.log(`  sin ninguna: ${sinNinguna.join(', ')}`);
}

(async () => {
  if (process.argv.includes('--catalogo')) await construirCatalogo();
  else if (process.argv.includes('--renderizar')) await renderizarCola();
  else if (process.argv.includes('--estado')) estado();
  else { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 31).join('\n')); process.exit(1); }
})().catch((error) => { console.error(error); process.exit(1); });

#!/usr/bin/env node
/**
 * OÍDO — TANDA: una matriz de A/B entera en un comando, en paralelo y sin repetir trabajo.
 * ============================================================================
 * Antes, un A/B era un bucle de shell llamando a renderizar.js una vez por rama y semilla,
 * en serie, y luego un numpy a mano para comparar. Eso costaba tres cosas:
 *
 *   · TIEMPO: en serie. Medido el 2026-09-13 en esta máquina (12 núcleos), un render de
 *     40 s tarda 76 s, de los que 67 son el export y solo 8,6 el arranque de Chrome. La
 *     curva de concurrencia: 4 a la vez dan 2,1× y 8 a la vez BAJAN a 1,8× (Chrome ya usa
 *     varios hilos por instancia). Por eso el defecto es 3 y el tope 4: pasarse va MÁS LENTO.
 *   · TRABAJO REPETIDO: en una sola sesión se renderizó tres veces el mismo estado con tres
 *     etiquetas distintas. La caché lo detecta por huella del código que de verdad suena.
 *   · ERRORES DE MÉTODO: el control en otra tanda, el primer render sesgado, comparar
 *     porcentajes sin mirar el total. Aquí van de serie.
 *
 * Uso:
 *   node scripts/oido/tanda.js --generos=celtic --semillas=7,33 \
 *     --ramas='{"base":{},"apagado":{"DRONE_SUB_GRAVE_MODO":"apagado"}}'
 *
 * La PRIMERA rama es la referencia (el control). Se renderiza en la MISMA tanda que el
 * resto — nunca se compara contra wav de otro día: dos renders del mismo código y semilla
 * en tandas distintas ya dieron diferencias grandes (ver docs/TESTING.md).
 *
 * Opciones: --segundos (40) · --paralelo (3) · --desde · --cara · --sin-cache · --solo-render
 *           --antes-de-componer='<js>' (salta al clímax sin componer lo anterior)
 *           --tras-cargar='<js>' (con la app cargada, antes de la precarga: aquí va una MEZCLA de géneros)
 *           --sin-control-ruido (quita el clon de la referencia; solo si corre prisa)
 *           --seccion=peak (dónde mira el PREVUELO de la sonda) · --sin-sonda · --forzar · --solo-prevuelo
 *           --para=gesto|timbre|mezcla|forma — cuántos segundos hacen falta DE VERDAD para
 *             esa pregunta (18/18/25/40). Un rasgueo no necesita 40 s y el export va a ~1×
 *             tiempo real, así que aquí está la mitad del tiempo de una tanda.
 *
 * CONTROL NEGATIVO de serie: se renderiza además un CLON de la primera rama, con los mismos
 * knobs. Lo que separe a la referencia de su clon es ruido de la máquina, no del cambio; ese
 * es el suelo contra el que hay que leer cualquier Δ. Para el veredicto:
 *   npm run -s oido -- comparar wav/<ref> wav/<variante> --ruido wav/control-ruido
 */
'use strict';
const { execFile, execFileSync } = require('child_process');
const { createHash } = require('crypto');   // `crypto` a secas ya es un global de Node: redeclararlo es error de lint
const { esperarTurno } = require('./comun');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const RENDERIZAR = path.join(__dirname, 'renderizar.js');
const BANDAS = path.join(__dirname, 'bandas.py');
const PYTHON = path.join(os.homedir(), '.local/share/mesa-oido/.venv/bin/python');
const DIRECTORIO_WAV = path.join(RAIZ, 'reportes', 'oido', 'wav');
const CACHE = path.join(RAIZ, 'reportes', 'oido', '.cache-tanda.json');

function valorDeArgumento(nombre, porDefecto) {
  const encontrado = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
}

const GENEROS = String(valorDeArgumento('generos', 'celtic')).split(',').map((g) => g.trim()).filter(Boolean);
const SEMILLAS = String(valorDeArgumento('semillas', '7')).split(',').map((s) => s.trim()).filter(Boolean);
// CUÁNTO HAY QUE RENDERIZAR SEGÚN QUÉ SE PREGUNTA (2026-09-15). El fijo de 40 s está
// dimensionado para juzgar la FORMA (que haya intro, break y clímax dentro de la ventana), y
// se pagaba entero también para preguntas que se contestan en cinco compases: si lo que se
// compara es un timbre o el gesto de una mano, el minuto extra no añade información, solo
// espera. El export va a ~1× tiempo real, así que aquí cada segundo que se quita es un
// segundo menos por render y por rama.
//   No es un atajo: es decir de antemano qué se está midiendo. --segundos sigue mandando si
// se pasa a mano.
const SEGUNDOS_POR_PREGUNTA = {
  gesto: 18,    // articulación, rasgueo, groove: se ve en cuatro compases
  timbre: 18,   // qué instrumento suena y cómo
  mezcla: 25,   // balance, graves, anchura: hace falta que entre la banda entera
  forma: 40,    // estructura, secciones, dramaturgia: la ventana ha de cubrir el arco
};
const PREGUNTA = valorDeArgumento('para', '');
if (PREGUNTA && !SEGUNDOS_POR_PREGUNTA[PREGUNTA]) {
  console.error(`--para=${PREGUNTA} no existe. Usa: ${Object.keys(SEGUNDOS_POR_PREGUNTA).join(' · ')}`);
  process.exit(1);
}
const SEGUNDOS = valorDeArgumento('segundos', String(SEGUNDOS_POR_PREGUNTA[PREGUNTA] || 40));
const DESDE = valorDeArgumento('desde', '');
const CARA = valorDeArgumento('cara', '');
const ANTES_DE_COMPONER = valorDeArgumento('antes-de-componer', '');
// --tras-cargar='<js>': con la app cargada y ANTES de la precarga del export (renderizar.js). Es donde
// hay que poner una MEZCLA de géneros: con --antes-de-componer el secundario llegaba después de la
// precarga y sus bancos no entraban (medido 10-07: la mano del alma muda, el oud en sinte).
const TRAS_CARGAR = valorDeArgumento('tras-cargar', '');
// Tope 4 a propósito: medido, 8 a la vez rinden MENOS que 4 (ver cabecera).
const PARALELO = Math.max(1, Math.min(4, Number(valorDeArgumento('paralelo', '3')) || 3));
const SIN_CACHE = process.argv.includes('--sin-cache');
const SOLO_RENDER = process.argv.includes('--solo-render');

let RAMAS;
try {
  RAMAS = JSON.parse(valorDeArgumento('ramas', '{"base":{}}'));
} catch (error) {
  console.error(`--ramas no es JSON válido: ${error.message}`);
  process.exit(1);
}
const NOMBRES_DE_RAMA = Object.keys(RAMAS);
if (!NOMBRES_DE_RAMA.length) { console.error('--ramas vacío'); process.exit(1); }

// CONTROL NEGATIVO (2026-09-15). Toda métrica se mueve sola: dos renders del MISMO código y la
// misma semilla no dan el mismo WAV (el arranque del motor no es determinista, está en
// docs/TESTING.md). Sin saber cuánto se mueve, un Δ de +0,02 se lee igual que uno de +0,40 —
// y por ahí se han colado conclusiones que eran la máquina respirando.
//   Se añade una rama CLON de la referencia: mismos knobs, así que suena igual por
// construcción, y lo que las separe es ruido puro. El override `__CONTROL_DE_RUIDO` no lo lee
// nadie: solo cambia la huella para que la caché no devuelva el wav de la referencia y se
// renderice de verdad (sin él, el clon sería el mismo archivo y el suelo saldría cero).
//   Cuesta un render por género y semilla. Se quita con --sin-control-ruido.
const RAMA_DE_RUIDO = 'control-ruido';
const CON_CONTROL_RUIDO = !process.argv.includes('--sin-control-ruido');
if (CON_CONTROL_RUIDO && !RAMAS[RAMA_DE_RUIDO]) {
  RAMAS[RAMA_DE_RUIDO] = { ...RAMAS[NOMBRES_DE_RAMA[0]], __CONTROL_DE_RUIDO: true };
  NOMBRES_DE_RAMA.push(RAMA_DE_RUIDO);
}

/**
 * Huella de lo que de verdad puede cambiar el sonido: el código del motor (src/ + app.js +
 * index.html) y los parámetros del render. Si dos renders comparten huella, suenan igual y
 * el segundo sobra. NO entran los assets: pesan 1,1 GB y no se editan a mano; si alguna vez
 * se tocan, --sin-cache.
 */
let huellaDelCodigoMemo = null;
function huellaDelCodigo() {
  if (huellaDelCodigoMemo) return huellaDelCodigoMemo;
  const resumen = createHash('sha1');
  const ficheros = [...new Set(execFileSync('git', ['ls-files', 'src', 'app.js', 'index.html'], { cwd: RAIZ }).toString().split('\n')
    // Los archivos aún sin `git add` también suenan (2026-11-03): sin ellos, editar un módulo nuevo no cambiaba la huella y
    // el registro o la caché devolvían lo hecho con la versión anterior. El arnés lo corrigió el 10-09; aquí faltaba.
    .concat(execFileSync('git', ['ls-files', '--others', '--exclude-standard', '--', 'src'], { cwd: RAIZ }).toString().split('\n')))]
    .filter(Boolean).sort();
  for (const relativo of ficheros) {
    const absoluto = path.join(RAIZ, relativo);
    try { resumen.update(relativo).update(fs.readFileSync(absoluto)); } catch (e) { /* borrado */ }
  }
  huellaDelCodigoMemo = resumen.digest('hex');
  return huellaDelCodigoMemo;
}

function huellaDelRender(genero, semilla, overrides) {
  return createHash('sha1').update(JSON.stringify({
    codigo: huellaDelCodigo(), genero, semilla, overrides,
    segundos: SEGUNDOS, desde: DESDE, cara: CARA, antes: ANTES_DE_COMPONER,
  })).digest('hex');
}

function leerCache() {
  try { return JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch (e) { return {}; }
}
function escribirCache(cache) {
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify(cache, null, 2));
}

// UN CHROME PARA VARIOS GÉNEROS (2026-09-15). De los ~76 s que cuesta un render, 8,6 son
// arrancar Chrome y 67 el export. renderizar.js YA reutiliza el navegador entre géneros (su
// `launch` está fuera del bucle), pero esta tanda lo invocaba una vez por cada combinación de
// rama/género/semilla, así que pagaba el arranque entero por cada uno. Agrupando los que
// comparten rama y semilla, una tanda de 3 géneros × 2 semillas × 3 ramas pasa de 18 arranques
// a 6: ~100 s menos sin tocar una sola nota de lo que suena.
function agruparPorNavegador(trabajos) {
  const grupos = new Map();
  for (const trabajo of trabajos) {
    const clave = `${trabajo.rama}\u0000${trabajo.semilla}`;
    if (!grupos.has(clave)) grupos.set(clave, { ...trabajo, generos: [] });
    grupos.get(clave).generos.push(trabajo.genero);
  }
  return [...grupos.values()];
}

function renderizar(trabajo) {
  return new Promise((resolver) => {
    const generosDelGrupo = trabajo.generos && trabajo.generos.length ? trabajo.generos : [trabajo.genero];
    const argumentos = [RENDERIZAR, `--generos=${generosDelGrupo.join(',')}`, `--segundos=${SEGUNDOS}`,
      `--semilla=${trabajo.semilla}`, `--etiqueta=${trabajo.rama}`,
      `--overrides=${JSON.stringify(trabajo.overrides)}`];
    if (DESDE) argumentos.push(`--desde=${DESDE}`);
    if (CARA) argumentos.push(`--cara=${CARA}`);
    if (ANTES_DE_COMPONER) argumentos.push(`--antes-de-componer=${ANTES_DE_COMPONER}`);
    if (TRAS_CARGAR) argumentos.push(`--tras-cargar=${TRAS_CARGAR}`);
    const arrancado = Date.now();
    execFile('node', argumentos, { cwd: RAIZ, maxBuffer: 1 << 24 }, (error, salida, errores) => {
      const segundos = ((Date.now() - arrancado) / 1000).toFixed(0);
      const linea = String(salida || '').split('\n').find((l) => l.includes('✓')) || '';
      const aviso = String(salida || '').includes('⚠') ? '  ⚠ (mira el log)' : '';
      const queSono = generosDelGrupo.join('+');
      if (error) console.log(`  ✗ ${trabajo.rama}/${queSono}-s${trabajo.semilla} (${segundos}s): ${String(errores || error.message).split('\n')[0]}`);
      else console.log(`  ✓ ${trabajo.rama.padEnd(12)} ${queSono}-s${trabajo.semilla}  ${segundos}s  ${linea.replace('✓ ', '').split('→')[0].trim()}${aviso}`);
      resolver({ ...trabajo, ok: !error });
    });
  });
}

async function enParalelo(trabajos, cuantos, hacer) {
  const pendientes = trabajos.slice();
  const hechos = [];
  const obreros = Array.from({ length: Math.min(cuantos, pendientes.length) }, async () => {
    while (pendientes.length) hechos.push(await hacer(pendientes.shift()));
  });
  await Promise.all(obreros);
  return hechos;
}

// PREVUELO CON LA SONDA (2026-09-16, "las mediciones son un rollo"): antes de gastar minutos de render
// se comprueba en segundos que las ramas SUENAN distinto. Si una rama dispara lo mismo que la
// referencia (mismas pistas, mismos timbres, mismo paneo), el A/B de audio solo mediría ruido: ese día
// se tiraron dos tandas de 20 min así (un timbre que nunca sonaba, un pan medido con la pista apagada).
//   --seccion=peak   sección donde mirar (def groove) · --sin-sonda lo salta · --forzar renderiza igual
const SECCION_DE_SONDA = valorDeArgumento('seccion', 'groove');
// Distancia entre lo que dispararon dos ramas: timbres que aparecen o desaparecen pesan mucho; el
// número de disparos y el recorrido del paneo, en proporción. El azar del directo mueve estas cifras
// entre dos pasadas IDÉNTICAS, así que la distancia sola no vale: se compara contra la de un CLON de la
// referencia medido en la misma página (control negativo; la primera versión, con huella exacta, dio
// por distintas dos ramas iguales).
function distanciaDeDisparos(primero, segundo) {
  const pistas = new Set([...Object.keys((primero && primero.porPista) || {}), ...Object.keys((segundo && segundo.porPista) || {})]);
  let distancia = 0;
  for (const pista of pistas) {
    const filaA = (primero.porPista || {})[pista] || { disparos: 0, timbres: {}, panMin: 0, panMax: 0 };
    const filaB = (segundo.porPista || {})[pista] || { disparos: 0, timbres: {}, panMin: 0, panMax: 0 };
    const timbresA = new Set(Object.keys(filaA.timbres)); const timbresB = new Set(Object.keys(filaB.timbres));
    for (const timbre of new Set([...timbresA, ...timbresB])) if (timbresA.has(timbre) !== timbresB.has(timbre)) distancia += 3;
    distancia += Math.abs(filaA.disparos - filaB.disparos) / Math.max(4, filaA.disparos, filaB.disparos);
    distancia += Math.abs((filaA.panMax - filaA.panMin) - (filaB.panMax - filaB.panMin));
  }
  return distancia;
}
function prevueloConSonda() {
  if (process.argv.includes('--sin-sonda')) return true;
  const ramasDeSonda = {};
  for (const rama of NOMBRES_DE_RAMA.filter((nombre) => nombre !== RAMA_DE_RUIDO)) ramasDeSonda[rama] = RAMAS[rama];
  const referencia = NOMBRES_DE_RAMA[0];
  ramasDeSonda['__clon-de-la-referencia'] = RAMAS[referencia];
  let hayProblema = false;
  for (const genero of GENEROS) {
    const argumentos = [path.join(__dirname, 'sonda.js'), `--genero=${genero}`, `--seccion=${SECCION_DE_SONDA}`,
      '--segundos=5', `--ramas=${JSON.stringify(ramasDeSonda)}`, '--json'];
    if (CARA) argumentos.push(`--cara=${CARA}`);
    let informes;
    try {
      const salida = execFileSync('node', argumentos, { cwd: RAIZ, maxBuffer: 1 << 24, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
      informes = JSON.parse(salida.trim().split('\n').pop());
    } catch (error) { console.log(`  ⚠ sonda de ${genero} no concluyente (${String(error.message).split('\n')[0]}): sigo sin prevuelo`); continue; }
    const ruido = distanciaDeDisparos(informes[referencia], informes['__clon-de-la-referencia']);
    for (const rama of Object.keys(informes).filter((nombre) => nombre !== referencia && !nombre.startsWith('__'))) {
      const distancia = distanciaDeDisparos(informes[referencia], informes[rama]);
      const distinta = distancia > Math.max(0.5, ruido * 2);
      console.log(`  ${distinta ? '✓' : '✗'} ${genero}/${SECCION_DE_SONDA} · "${rama}" vs "${referencia}": distancia ${distancia.toFixed(2)} (ruido del clon ${ruido.toFixed(2)})`);
      if (!distinta) {
        hayProblema = true;
        console.log('    Dispara lo mismo que la referencia: el A/B de audio mediría ruido. Comprueba que el knob suene (npm run oido:sonda -- --origen) o usa --forzar.');
      }
    }
  }
  return !hayProblema || process.argv.includes('--forzar');
}

(async () => {
  // TURNO compartido (comun.js): la tanda lo reserva y sus renders hijos, del mismo grupo de procesos, lo heredan.
  await esperarTurno(`tanda ${GENEROS.join(',')} × ${NOMBRES_DE_RAMA.length} ramas`);
  console.log('PREVUELO · sonda (segundos, sin audio)');
  if (!prevueloConSonda()) { process.exitCode = 2; return; }
  if (process.argv.includes('--solo-prevuelo')) return;
  const cache = SIN_CACHE ? {} : leerCache();
  const todos = [];
  for (const rama of NOMBRES_DE_RAMA) {
    for (const genero of GENEROS) {
      for (const semilla of SEMILLAS) {
        const overrides = RAMAS[rama] || {};
        todos.push({
          rama, genero, semilla, overrides,
          huella: huellaDelRender(genero, semilla, overrides),
          // Mismo nombre que escribe renderizar.js: con --cara lleva la cara dentro, y sin ella la tanda
          // no encontraba sus propios wav y tiraba el análisis entero (2026-09-16, 20 min perdidos).
          wav: path.join(DIRECTORIO_WAV, rama, `${genero}${CARA ? '-' + CARA : ''}-s${semilla}.wav`),
        });
      }
    }
  }

  const reutilizados = [];
  const porHacer = [];
  for (const trabajo of todos) {
    const anotado = cache[trabajo.wav];
    if (!SIN_CACHE && anotado === trabajo.huella && fs.existsSync(trabajo.wav)) reutilizados.push(trabajo);
    else porHacer.push(trabajo);
  }

  console.log(`\nOÍDO · TANDA — ${NOMBRES_DE_RAMA.length} rama(s) × ${GENEROS.length} género(s) × ${SEMILLAS.length} semilla(s) = ${todos.length} render(s)`);
  console.log(`  referencia: "${NOMBRES_DE_RAMA[0]}"  ·  ${SEGUNDOS}s  ·  ${PARALELO} en paralelo`);
  if (reutilizados.length) console.log(`  ${reutilizados.length} en caché (mismo código y mismos parámetros): no se repiten`);

  const arrancado = Date.now();
  if (porHacer.length) {
    // CALENTAMIENTO: el primer render de una tanda sale sesgado (bancos que aún se están
    // decodificando la primera vez). Se hace uno de usar y tirar y NO se mide. Cuesta ~1
    // render y evita el fallo de método que ya invalidó tres veredictos (2026-09-13).
    console.log('  calentando (este render se tira)…');
    await renderizar({ ...porHacer[0], rama: '_calentamiento' });
    fs.rmSync(path.join(DIRECTORIO_WAV, '_calentamiento'), { recursive: true, force: true });

    const grupos = agruparPorNavegador(porHacer);
    console.log(`  renderizando ${porHacer.length} en ${grupos.length} arranque(s) de Chrome…`);
    const hechos = await enParalelo(grupos, PARALELO, renderizar);
    // La caché se anota por WAV, no por grupo: un grupo que falla no debe invalidar los wav
    // de sus compañeros, ni uno que va bien dar por buenos los que no llegaron a escribirse.
    for (const grupo of hechos) {
      if (!grupo.ok) continue;
      for (const trabajo of porHacer) {
        if (trabajo.rama !== grupo.rama || trabajo.semilla !== grupo.semilla) continue;
        if (fs.existsSync(trabajo.wav)) cache[trabajo.wav] = trabajo.huella;
      }
    }
    if (!SIN_CACHE) escribirCache(cache);
  }
  console.log(`  ${((Date.now() - arrancado) / 1000 / 60).toFixed(1)} min`);

  if (SOLO_RENDER) return;
  if (!fs.existsSync(PYTHON)) {
    console.log(`\n  (sin análisis: no existe ${PYTHON} — instala el venv del oído)`);
    return;
  }
  // El informe se imprime PASE LO QUE PASE (2026-09-15). bandas.py sale con código 1 cuando
  // falta algún wav —un aviso razonable: el análisis está incompleto— y execFileSync lanza con
  // cualquier código distinto de cero, así que la tanda moría tirando a la basura el análisis
  // que YA había calculado y dejando en pantalla un volcado de bytes del Buffer. Media hora de
  // renders para no ver el resultado, teniéndolo hecho.
  //   Ahora la salida se imprime siempre y el código distinto de cero es lo que es: un aviso.
  let analisis;
  let incompleto = false;
  try {
    analisis = execFileSync(PYTHON, [BANDAS, '--wav', DIRECTORIO_WAV,
      '--ramas', NOMBRES_DE_RAMA.join(','), '--semillas', SEMILLAS.join(','),
      '--generos', GENEROS.join(',')], { cwd: RAIZ, maxBuffer: 1 << 24 });
  } catch (error) {
    analisis = error.stdout;
    incompleto = true;
    if (!analisis || !analisis.length) {
      console.error(`\n  ✗ el análisis de bandas falló sin decir nada: ${String(error.stderr || error.message).split('\n')[0]}`);
    }
  }
  if (analisis && analisis.length) console.log(analisis.toString());
  if (incompleto) console.log('  (análisis incompleto — mira el aviso de arriba; los renders que sí están sirven)');

  if (CON_CONTROL_RUIDO) {
    console.log('\n  Para el VEREDICTO con suelo de ruido (qué Δ significa algo y qué no):');
    console.log(`    npm run -s oido -- comparar ${path.relative(RAIZ, path.join(DIRECTORIO_WAV, NOMBRES_DE_RAMA[0]))} `
      + `${path.relative(RAIZ, path.join(DIRECTORIO_WAV, NOMBRES_DE_RAMA[1] || NOMBRES_DE_RAMA[0]))} `
      + `--ruido ${path.relative(RAIZ, path.join(DIRECTORIO_WAV, RAMA_DE_RUIDO))}`);
  }
})();

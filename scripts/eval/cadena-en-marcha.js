#!/usr/bin/env node
/**
 * LA CADENA EN MARCHA — ¿las pasadas de acabado actúan cuando toca, en su turno, y sin deshacerse unas a otras? (2026-10-13)
 * ================================================================================================
 * El usuario: «hay mil ideas de compositores y de creación de música, ¿se aplican todas correctamente, en el orden
 * adecuado, en su turno y sin pisarse?». `check:cadenaacabado` vigila que el ORDEN escrito en el embudo
 * (refresh-managed-clip-midi.js) sea el declarado, leyendo el código; no ve lo que pasa al sonar. Esto lo mide:
 *
 * Envuelve cada pasada de la cadena declarada (scripts/audit/cadena-de-acabado.json) en el momento en que su namespace
 * se publica en window — ANTES de que el monolito la desestructure — y, clip a clip, apunta qué cambia cada una en cada
 * nota (altura, inicio, duración, fuerza) y qué notas añade o quita. Con eso:
 *
 *   DESHACE      la pasada B devuelve un atributo de una nota al valor que tenía ANTES de que A lo cambiara:
 *                el trabajo de A no llega a sonar (el «toco y no cambia nada»).
 *   BORRA        B quita notas que A había añadido o retocado.
 *   REPISA       B vuelve a cambiar un atributo que A ya cambió (informativo: en fuerza/duración suele ser
 *                composición —dinámica sobre dinámica—; en altura merece mirarse).
 *   NUNCA        pasada declarada que no cambia nada en ningún clip del género (¿apagada, mal enrutada, o no le toca?).
 *
 * Las pasadas «en línea» del embudo no se pueden envolver y no se miden. Una pasada que llama a otra de la lista se
 * atribuye entera a la de fuera. La reconstrucción de notas idénticas (array nuevo, mismo contenido) no cuenta.
 *
 * Uso:
 *   node scripts/eval/cadena-en-marcha.js --generos=pop,rock,country --canciones=1 --compases=64
 *   (pesado: una canción por género con el navegador; con flock + nice, de uno en uno)
 * Salida: tabla por consola + reportes/eval/cadena-en-marcha.json (--salida=ruta.json para otro sitio)
 *   node scripts/eval/cadena-en-marcha.js --generos=country --cara=bluegrass   # una cara fijada
 *   node scripts/eval/cadena-en-marcha.js --resumir=carpeta   # junta los .json de una carpeta, sin navegador
 * Todos los géneros, de noche y por partes: scripts/eval/cadena-nocturna.sh
 */
'use strict';
const fs = require('fs');
const path = require('path');
const arnes = require('../lib/arnes-cancion');

const RAIZ = path.resolve(__dirname, '..', '..');
const valor = (nombre, porDefecto) => {
  const encontrado = process.argv.find((argumento) => argumento.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const GENEROS = String(valor('generos', 'pop,rock,country')).split(',').filter(Boolean);
const CANCIONES = Math.max(1, Number(valor('canciones', '1')) || 1);
const COMPASES = Math.max(16, Number(valor('compases', '64')) || 64);
const KNOBS = JSON.parse(valor('knobs', '{}'));
// --cara=bluegrass fija la cara (como el juez, con __forceSongRecipe): una pasada que solo vive en una cara no se juzga
// esperando a que el sorteo la saque.
const CARA_FIJADA = valor('cara', '');
const SALIDA = path.resolve(valor('salida', path.join(RAIZ, 'reportes/eval/cadena-en-marcha.json')));
const CARPETA_A_RESUMIR = valor('resumir', '');

// ¿Qué namespace publica cada pasada? Las que el embudo llama por su nombre suelto vienen desestructuradas de un
// namespace (window.AcabadoSaneoYRegistro, …): se busca el archivo que define la función y el namespace que exporta.
function mapaDePasadas() {
  const cadena = JSON.parse(fs.readFileSync(path.join(RAIZ, 'scripts/audit/cadena-de-acabado.json'), 'utf8'));
  const archivos = [];
  (function recorrer(carpeta) {
    for (const entrada of fs.readdirSync(carpeta, { withFileTypes: true })) {
      const ruta = path.join(carpeta, entrada.name);
      if (entrada.isDirectory()) recorrer(ruta);
      else if (entrada.name.endsWith('.js')) archivos.push(ruta);
    }
  })(path.join(RAIZ, 'src'));
  const codigos = archivos.map((archivo) => fs.readFileSync(archivo, 'utf8'));
  const porNamespace = {};   // namespace → { metodo: nombreEnLaCadena }
  const sinEnvolver = [];
  for (const { nombre } of cadena) {
    if (nombre.startsWith('en línea')) { sinEnvolver.push(nombre); continue; }
    let espacio = null;
    let metodo = nombre;
    if (nombre.includes('.')) [espacio, metodo] = nombre.split('.');
    else {
      for (const codigo of codigos) {
        if (!new RegExp(`function\\s+${metodo}\\s*\\(`).test(codigo)) continue;
        const exporta = codigo.match(/window\.([A-Z]\w+)\s*=\s*\{/);
        if (exporta && new RegExp(`\\b${metodo}\\b`).test(codigo.slice(codigo.indexOf(exporta[0])))) { espacio = exporta[1]; break; }
      }
    }
    if (!espacio) { sinEnvolver.push(nombre); continue; }
    (porNamespace[espacio] = porNamespace[espacio] || {})[metodo] = nombre;
  }
  return { orden: cadena.map((pasada) => pasada.nombre), porNamespace, sinEnvolver };
}

// Corre en la página ANTES que la app. Autocontenida (se serializa como texto).
function espiaDeLaCadena(porNamespace) {
  const registro = new WeakMap();   // nota → { altura: {quien, antes}, …, anadidaPor }
  const datos = { pasadas: {}, cruces: {} };
  const ATRIBUTOS = [['altura', 'pitch'], ['inicio', 'startStep'], ['duracion', 'durationSteps'], ['fuerza', 'velocity'], ['rubato', 'microShift'], ['desliza', 'bendDesde']];
  const foto = (nota) => ATRIBUTOS.map(([, campo]) => nota[campo]);
  let profundidad = 0;
  const cuenta = (tabla, clave, cuanto = 1) => { tabla[clave] = (tabla[clave] || 0) + cuanto; };
  const midiDe = (argumentos) => {
    for (const argumento of argumentos) {
      if (!argumento || typeof argumento !== 'object') continue;
      if (argumento.midiClipId && window.midiClips && window.midiClips[argumento.midiClipId]) return window.midiClips[argumento.midiClipId];
      if (Array.isArray(argumento.notes)) return argumento;
    }
    return null;
  };
  const pistaDe = (argumentos, midi) => {
    for (const argumento of argumentos) if (argumento && typeof argumento === 'object' && argumento.trackId) return String(argumento.trackId);
    return String((midi && midi.trackId) || '?');
  };
  // QUIÉN ESCRIBIÓ LO QUE SE CORRIGE (2026-11-05, F2 de la partitura vertical): la altura movida, por el generador del
  // clip (su traza). Para retirar una correctora hay que saber qué escritores le dan trabajo.
  const generadorDe = (argumentos) => {
    for (const argumento of argumentos) {
      const traza = argumento && typeof argumento === 'object' && argumento.__compositionTrace;
      if (traza && traza.generator) return String(traza.generator).replace(/[#(].*$/, '');
    }
    return '?';
  };
  const tupla = (nota) => foto(nota).join('|');
  const ES_SOLISTA = /^(lead|melody|instrument|guitar_lead)$/i;   // guitar_lead: la voz que canta en soul, rock, blues… (revisión cruzada 12-18)
  const TECHO_DE_FUERZA = 120;
  const clipsVistos = new WeakSet();
  function comparar(nombre, pista, midi, antes, generador) {
    const fila = datos.pasadas[nombre] || (datos.pasadas[nombre] = { llamadas: 0, clipsCambiados: 0, porPista: {}, alturaPorGenerador: {}, anadidas: 0, quitadas: 0 });
    fila.llamadas += 1;
    // Lo que el ESCRITOR ya trae en el techo, antes de ninguna pasada: se cuenta la primera vez que se ve el clip.
    if (ES_SOLISTA.test(pista) && !clipsVistos.has(midi)) {
      clipsVistos.add(midi);
      datos.solistaAlEntrar = datos.solistaAlEntrar || { notas: 0, enElTecho: 0 };
      for (const fotoPrevia of antes.values()) { datos.solistaAlEntrar.notas += 1; if (fotoPrevia[3] >= TECHO_DE_FUERZA) datos.solistaAlEntrar.enElTecho += 1; }
    }
    const despues = Array.isArray(midi.notes) ? midi.notes : [];
    const conjuntoDespues = new Set(despues);
    const nuevas = despues.filter((nota) => !antes.has(nota));
    const idas = [...antes.keys()].filter((nota) => !conjuntoDespues.has(nota));
    // Reconstrucción idéntica: la nota nueva hereda el registro de la ida con el mismo contenido y no cuenta.
    const idasPorTupla = new Map();
    for (const nota of idas) { const clave = antes.get(nota).join('|'); (idasPorTupla.get(clave) || idasPorTupla.set(clave, []).get(clave)).push(nota); }
    let sueltas = [];
    for (const nota of nuevas) {
      const iguales = idasPorTupla.get(tupla(nota));
      if (iguales && iguales.length) { const vieja = iguales.pop(); if (registro.has(vieja)) registro.set(nota, registro.get(vieja)); } else sueltas.push(nota);
    }
    // Lo reconstruido CAMBIADO es la misma nota: se empareja con la ida de la misma posición y altura, luego de la misma
    // posición. Solo lo que queda sin pareja se ha añadido o quitado de verdad.
    let restantes = [...idasPorTupla.values()].flat();
    const parejas = [];
    const criterios = [(vieja, nueva) => antes.get(vieja)[1] === nueva.startStep && antes.get(vieja)[0] === nueva.pitch,
      (vieja, nueva) => antes.get(vieja)[1] === nueva.startStep];
    for (const criterio of criterios) {
      const siguenSueltas = [];
      for (const nota of sueltas) {
        const indice = restantes.findIndex((vieja) => criterio(vieja, nota));
        if (indice >= 0) { parejas.push([restantes[indice], nota]); restantes.splice(indice, 1); } else siguenSueltas.push(nota);
      }
      sueltas = siguenSueltas;
    }
    const anadidas = sueltas;
    const quitadas = restantes;
    let cambio = anadidas.length + quitadas.length;
    const comparadas = despues.filter((nota) => antes.has(nota)).map((nota) => [nota, nota]).concat(parejas);
    for (const [vieja, nota] of comparadas) {
      const previo = antes.get(vieja);
      const marca = registro.get(vieja) || {};
      ATRIBUTOS.forEach(([atributo, campo], indice) => {
        if (previo[indice] === nota[campo]) return;
        cambio += 1;
        fila[atributo] = (fila[atributo] || 0) + 1;
        if (atributo === 'altura') cuenta(fila.alturaPorGenerador, `${pista}·${generador || '?'}`);
        // QUIÉN LLEVA AL SOLISTA AL TECHO (2026-12-18): devolverDinamicaAlSolista rehace la fuerza del solista que llega
        // saturado (≥ 60 % de sus notas a 120 o más). Para darle UN dueño a la fuerza hay que saber qué pasada la sube ahí.
        if (atributo === 'fuerza' && ES_SOLISTA.test(pista)) {
          if (previo[indice] < TECHO_DE_FUERZA && nota[campo] >= TECHO_DE_FUERZA) fila.llevaAlTecho = (fila.llevaAlTecho || 0) + 1;
          if (previo[indice] >= TECHO_DE_FUERZA && nota[campo] < TECHO_DE_FUERZA) fila.bajaDelTecho = (fila.bajaDelTecho || 0) + 1;
        }
        const anterior = marca[atributo];
        // LA MISMA PASADA OTRA VEZ SOBRE LA MISMA NOTA (2026-12-18): el clip se rehace y la nota sobrevive. En fuerza, una
        // pasada que multiplica sin sello acumula: ×1,17 dos veces ya es ×1,37.
        if (anterior && anterior.quien === nombre) fila[`${atributo}OtraVez`] = (fila[`${atributo}OtraVez`] || 0) + 1;
        if (anterior && anterior.quien !== nombre) {
          cuenta(datos.cruces, `REPISA|${atributo}|${anterior.quien}|${nombre}`);
          if (nota[campo] === anterior.antes) cuenta(datos.cruces, `DESHACE|${atributo}|${anterior.quien}|${nombre}`);
        }
        marca[atributo] = { quien: nombre, antes: previo[indice] };
      });
      registro.set(nota, marca);
    }
    for (const nota of quitadas) {
      const marca = registro.get(nota);
      if (!marca) continue;
      const autores = new Set([marca.anadidaPor, ...ATRIBUTOS.map(([atributo]) => marca[atributo] && marca[atributo].quien)].filter((quien) => quien && quien !== nombre));
      for (const autor of autores) cuenta(datos.cruces, `BORRA|notas|${autor}|${nombre}`);
    }
    for (const nota of anadidas) registro.set(nota, { anadidaPor: nombre });
    fila.anadidas += anadidas.length;
    fila.quitadas += quitadas.length;
    if (cambio > 0) { fila.clipsCambiados += 1; cuenta(fila.porPista, pista); }
  }
  function envolver(funcion, nombre) {
    if (typeof funcion !== 'function' || funcion.__espiada) return funcion;
    const envuelta = function (...argumentos) {
      const midi = profundidad === 0 ? midiDe(argumentos) : null;
      if (!midi) { profundidad += 1; try { return funcion.apply(this, argumentos); } finally { profundidad -= 1; } }
      const antes = new Map((Array.isArray(midi.notes) ? midi.notes : []).map((nota) => [nota, foto(nota)]));
      profundidad += 1;
      let resultado;
      try { resultado = funcion.apply(this, argumentos); } finally { profundidad -= 1; }
      try { comparar(nombre, pistaDe(argumentos, midi), midi, antes, generadorDe(argumentos)); } catch (e) { cuenta(datos, 'erroresDelEspia'); }
      return resultado;
    };
    envuelta.__espiada = true;
    return envuelta;
  }
  for (const [espacio, metodos] of Object.entries(porNamespace)) {
    let guardado;
    const vestir = (objeto) => {
      if (!objeto || typeof objeto !== 'object') return objeto;
      for (const [metodo, nombre] of Object.entries(metodos)) if (typeof objeto[metodo] === 'function') objeto[metodo] = envolver(objeto[metodo], nombre);
      return new Proxy(objeto, { set(destino, clave, nuevo) { destino[clave] = metodos[clave] ? envolver(nuevo, metodos[clave]) : nuevo; return true; } });
    };
    Object.defineProperty(window, espacio, { configurable: true, enumerable: true, get: () => guardado, set: (objeto) => { guardado = vestir(objeto); } });
  }
  window.__cadenaEnMarcha = datos;
}

async function medir({ porNamespace }) {
  const antesDeCargar = `(${espiaDeLaCadena.toString()})(${JSON.stringify(porNamespace)});`;
  const sesion = await arnes.abrir({ cache: false });
  const resultados = [];
  try {
    for (const genero of GENEROS) {
      for (let cancion = 1; cancion <= CANCIONES; cancion += 1) {
        const grabacion = await sesion.grabar({ genero, numeroCancion: cancion, compases: COMPASES, knobs: KNOBS, antesDeCargar: CARA_FIJADA ? `${antesDeCargar}\nwindow.__forceSongRecipe = ${JSON.stringify(CARA_FIJADA)};` : antesDeCargar, recoger: 'window.__cadenaEnMarcha' });
        if (CARA_FIJADA && grabacion.cara !== CARA_FIJADA) process.stdout.write(`  ⚠ sonó «${grabacion.cara}», no «${CARA_FIJADA}»: no se pudo fijar la cara\n`);
        resultados.push({ genero, cancion, cara: grabacion.cara, datos: grabacion.recogido || {} });
        process.stdout.write(`  ${genero} #${cancion} ${grabacion.cara || ''} · ${Object.keys((grabacion.recogido || {}).pasadas || {}).length} pasadas vistas\n`);
      }
    }
  } finally { await sesion.cerrar(); }
  return resultados;
}

function leerCarpeta(carpeta) {
  return fs.readdirSync(carpeta).filter((archivo) => archivo.endsWith('.json')).sort()
    .flatMap((archivo) => JSON.parse(fs.readFileSync(path.join(carpeta, archivo), 'utf8')).resultados || []);
}

(async () => {
  const mapa = mapaDePasadas();
  const { orden, sinEnvolver } = mapa;
  const resultados = CARPETA_A_RESUMIR ? leerCarpeta(CARPETA_A_RESUMIR) : await medir(mapa);
  // Sin datos del espía, «nunca actúan» sería mentira: todas las pasadas saldrían como inútiles.
  const vacios = resultados.filter(({ datos }) => !Object.keys((datos || {}).pasadas || {}).length).map(({ genero }) => genero);
  if (!resultados.length || vacios.length) throw new Error(`grabaciones sin pasadas vistas: ${vacios.join(', ') || 'todas'}`);
  const generosMedidos = [...new Set(resultados.map(({ genero }) => genero))];
  if (CARPETA_A_RESUMIR) console.log(`${generosMedidos.length} géneros medidos: ${generosMedidos.join(', ')}`);

  // Agregado: cruces por tipo, y en cuántos géneros sale cada uno.
  const cruces = {};
  const actuaEn = {};
  for (const { genero, datos } of resultados) {
    for (const [clave, veces] of Object.entries(datos.cruces || {})) {
      const fila = cruces[clave] || (cruces[clave] = { veces: 0, generos: new Set() });
      fila.veces += veces; fila.generos.add(genero);
    }
    for (const [nombre, fila] of Object.entries(datos.pasadas || {})) if (fila.clipsCambiados > 0) (actuaEn[nombre] = actuaEn[nombre] || new Set()).add(genero);
  }
  const posicion = (nombre) => orden.indexOf(nombre);
  console.log('\nCRUCES (B actúa DESPUÉS de A sobre las mismas notas):');
  for (const tipo of ['DESHACE', 'BORRA', 'REPISA']) {
    const filas = Object.entries(cruces).filter(([clave]) => clave.startsWith(tipo + '|')).sort((a, b) => b[1].veces - a[1].veces);
    console.log(`\n  ${tipo} (${filas.length})`);
    for (const [clave, fila] of filas.slice(0, tipo === 'REPISA' ? 25 : 40)) {
      const [, atributo, autor, pisador] = clave.split('|');
      console.log(`    ${String(fila.veces).padStart(6)}  ${atributo.padEnd(8)} ${autor} [${posicion(autor)}] → ${pisador} [${posicion(pisador)}]  · ${[...fila.generos].join(',')}`);
    }
  }
  if (CARPETA_A_RESUMIR) {
    console.log('\nEN CUÁNTOS GÉNEROS ACTÚA CADA PASADA (de menos a más):');
    for (const nombre of [...new Set(orden)].filter((pasada) => actuaEn[pasada]).sort((a, b) => actuaEn[a].size - actuaEn[b].size)) {
      const generos = [...actuaEn[nombre]];
      console.log(`    ${String(generos.length).padStart(3)}  ${nombre}${generos.length <= 4 ? ` · ${generos.join(',')}` : ''}`);
    }
  }
  console.log('\nNUNCA ACTÚAN en estos géneros:');
  for (const nombre of orden) if (!sinEnvolver.includes(nombre) && !actuaEn[nombre]) console.log(`    [${posicion(nombre)}] ${nombre}`);
  console.log(`\nSin medir (en línea o sin namespace): ${sinEnvolver.join(' · ')}`);
  if (CARPETA_A_RESUMIR) return;
  fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
  fs.writeFileSync(SALIDA, JSON.stringify({ fecha: new Date().toISOString(), generos: GENEROS, resultados, orden, sinEnvolver }, null, 1));
  console.log(`→ ${path.relative(RAIZ, SALIDA)}`);
})().catch((error) => { console.error(error); process.exit(1); });

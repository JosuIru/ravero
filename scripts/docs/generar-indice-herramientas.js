#!/usr/bin/env node
/**
 * ÍNDICE DE HERRAMIENTAS — el catálogo de las varas, generado desde sus propias cabeceras.
 * ================================================================================================
 * NACE DE UNA MEDICIÓN (2026-09-21): 270 varas de diagnóstico, 47.000 líneas, y NINGÚN índice.
 * Cada sesión que empieza con un síntoma ("el bajo de funk suena vacío") gasta su primera media
 * hora en `ls` y `grep` averiguando si la vara ya existe — y casi siempre existe. Como no se
 * encuentra, se escribe la 271: cien varas nuevas en dos meses, 62 de ellas sin alias en
 * package.json NI mención en ningún documento. El monolito de `src/` se reprodujo en `scripts/`.
 *
 * Este generador NO inventa documentación: lee la cabecera que cada vara ya trae (título, la
 * pregunta que responde, los ejemplos de uso) y la cruza con package.json y con git. Si una vara
 * tiene mala cabecera, sale mal en el índice — y eso es la señal de que hay que arreglar la
 * cabecera, no el índice.
 *
 *   node scripts/docs/generar-indice-herramientas.js            # escribe docs/HERRAMIENTAS.md
 *   node scripts/docs/generar-indice-herramientas.js --check    # falla si el índice está rancio
 *
 * Emite además `scripts/herramientas-indice.json`, que es lo que consulta `npm run que`.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const RAIZ_DEL_PROYECTO = path.resolve(__dirname, '..', '..');
const RUTA_DEL_INDICE_MARKDOWN = path.join(RAIZ_DEL_PROYECTO, 'docs', 'HERRAMIENTAS.md');
const RUTA_DEL_INDICE_JSON = path.join(RAIZ_DEL_PROYECTO, 'scripts', 'herramientas-indice.json');

// Carpetas que contienen varas de diagnóstico. `ingest`, `build`, `train` y `deploy` quedan fuera
// a propósito: son tubería de datos y despliegue, no preguntas sobre lo que hace el motor.
const CARPETAS_DE_VARAS = ['eval', 'eval/lectores', 'audit', 'validate', 'debug', 'oido', 'refactor', 'report', 'motor', 'timbre'];

// Una vara que empieza su cabecera con una de estas palabras se declara a sí misma superada.
const MARCAS_DE_VARA_SUPERADA = /^(SUCEDIDA|SUSTITUID|OBSOLET|DEPRECA|RETIRAD|MUERTA)/i;

function listarVaras() {
  const varas = [];
  for (const carpeta of CARPETAS_DE_VARAS) {
    const directorio = path.join(RAIZ_DEL_PROYECTO, 'scripts', carpeta);
    if (!fs.existsSync(directorio)) continue;
    for (const nombreDeArchivo of fs.readdirSync(directorio).sort()) {
      if (!nombreDeArchivo.endsWith('.js') && !nombreDeArchivo.endsWith('.py')) continue;
      // `build-*` y `bake-*` CONSTRUYEN bancos de samples: son tubería, no preguntan nada sobre
      // el motor, y colarlos en el catálogo solo añade ruido a las búsquedas.
      if (/^(build|bake)-/.test(nombreDeArchivo)) continue;
      const rutaRelativa = path.posix.join('scripts', carpeta, nombreDeArchivo);
      if (!fs.statSync(path.join(RAIZ_DEL_PROYECTO, rutaRelativa)).isFile()) continue;
      varas.push(rutaRelativa);
    }
  }
  return varas;
}

/** Devuelve las líneas del primer bloque de comentario del archivo, ya sin adornos. */
function leerCabecera(rutaRelativa) {
  const lineasDelArchivo = fs.readFileSync(path.join(RAIZ_DEL_PROYECTO, rutaRelativa), 'utf8')
    .split('\n').slice(0, 60);
  const lineasLimpias = [];
  let dentroDelBloque = false;
  for (const linea of lineasDelArchivo) {
    const texto = linea.trim();
    if (!dentroDelBloque) {
      if (texto.startsWith('#!') || texto === '' || texto.startsWith("'use strict'")) continue;
      if (texto.startsWith('/**') || texto.startsWith('/*')) { dentroDelBloque = true; }
      else if (texto.startsWith('"""') || texto.startsWith("'''")) { dentroDelBloque = 'docstring'; }
      else if (texto.startsWith('//') || texto.startsWith('#')) { dentroDelBloque = true; }
      else break; // el archivo empieza con código: no hay cabecera que leer
    }
    if (dentroDelBloque) {
      if (texto.startsWith('*/')) break;
      if (dentroDelBloque === 'docstring' && lineasLimpias.length && /^("""|''')/.test(texto)) break;
      const sinAdornos = texto
        .replace(/^\/\*\*?/, '').replace(/\*\/$/, '')
        .replace(/^("""|''')/, '').replace(/("""|''')$/, '')
        .replace(/^\*\s?/, '').replace(/^\/\/\s?/, '').replace(/^#\s?/, '')
        .trim();
      if (/^[=~-]{4,}$/.test(sinAdornos)) continue; // la raya bajo el título no aporta nada
      lineasLimpias.push(sinAdornos);
      if (lineasLimpias.length > 40) break;
    }
  }
  while (lineasLimpias.length && lineasLimpias[0] === '') lineasLimpias.shift();
  return lineasLimpias;
}

/**
 * Del bloque de cabecera saca título y pregunta. El título es la primera línea con contenido,
 * salvo que esa línea sea la nota de "esta vara ya no se usa": entonces se anota el estado y el
 * título se busca más abajo, que es donde lo dejaron al añadir la nota encima.
 */
function interpretarCabecera(lineasDeCabecera) {
  let estado = 'viva';
  let indiceDelTitulo = 0;
  if (lineasDeCabecera.length && MARCAS_DE_VARA_SUPERADA.test(lineasDeCabecera[0])) {
    estado = 'superada';
    // El título real es la primera línea siguiente que parece un título (empieza en mayúsculas
    // sostenidas), no la continuación en prosa de la nota de retirada.
    const indiceEncontrado = lineasDeCabecera.findIndex((linea, indice) =>
      indice > 0 && /^[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ\s"'·-]{4,}/.test(linea));
    indiceDelTitulo = indiceEncontrado === -1 ? 0 : indiceEncontrado;
  }

  const lineaDelTitulo = (lineasDeCabecera[indiceDelTitulo] || '').trim();
  const tituloCompleto = lineaDelTitulo.replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/, '');

  // El formato de la casa es "NOMBRE — a qué pregunta responde". Si hay guion largo, lo de la
  // derecha es justamente lo que sirve para buscar.
  const partesDelTitulo = tituloCompleto.split(/\s+[—–]\s+/);
  const nombre = partesDelTitulo[0].trim();
  let pregunta = partesDelTitulo.slice(1).join(' — ').trim();

  // La frase interrogativa de la cabecera describe la vara mejor que ninguna otra cosa: cuando
  // existe, manda sobre el título. Las cabeceras buenas de este repo casi siempre tienen una.
  const cuerpoDeLaCabecera = lineasDeCabecera.slice(indiceDelTitulo).join(' ');
  const interrogativa = cuerpoDeLaCabecera.match(/¿[^?]{10,170}\?/);
  if (interrogativa && (!pregunta || pregunta.length < 25)) pregunta = interrogativa[0];

  // Un "título" que no lo parece (prosa, o el propio nombre del archivo) no informa de nada.
  const tituloEsUtil = /[A-ZÁÉÍÓÚÑ]{3}/.test(nombre) && !/\.(js|py)$/.test(nombre);
  if (!pregunta && !tituloEsUtil) pregunta = '';
  if (!pregunta) {
    const primeraFrase = lineasDeCabecera.slice(indiceDelTitulo + 1).find(linea => linea.length > 25);
    if (primeraFrase) pregunta = primeraFrase.slice(0, 160);
  }

  const ejemplosDeUso = lineasDeCabecera
    .filter(linea => /^(node |npm run |python3? |~\/)/.test(linea))
    .map(linea => linea.split(/\s{2,}#/)[0].trim())
    .slice(0, 3);

  return { nombre, pregunta, estado, ejemplosDeUso, cuerpo: lineasDeCabecera.join(' ') };
}

function aliasPorArchivo() {
  const scriptsDePaquete = JSON.parse(
    fs.readFileSync(path.join(RAIZ_DEL_PROYECTO, 'package.json'), 'utf8')).scripts;
  const aliasDeCadaArchivo = new Map();
  for (const [alias, comando] of Object.entries(scriptsDePaquete)) {
    for (const coincidencia of comando.matchAll(/scripts\/[\w./-]+\.(?:js|py|sh)/g)) {
      const rutaCitada = coincidencia[0];
      if (!aliasDeCadaArchivo.has(rutaCitada)) aliasDeCadaArchivo.set(rutaCitada, []);
      // Un alias compuesto (`check` llama a diez) no describe a ninguna de las diez: se ignora.
      if (comando.split('&&').length === 1) aliasDeCadaArchivo.get(rutaCitada).push(alias);
    }
  }
  return aliasDeCadaArchivo;
}

function textoDeLosDocumentos() {
  // OJO: el propio índice cita las 316 varas. Si entrara aquí, ninguna sería huérfana jamás —
  // el catálogo se validaría a sí mismo y la señal de poda desaparecería.
  try {
    return execSync('cat $(ls docs/*.md docs/**/*.md ./*.md 2>/dev/null | grep -v HERRAMIENTAS.md) 2>/dev/null || true',
      { cwd: RAIZ_DEL_PROYECTO, maxBuffer: 64 * 1024 * 1024, shell: '/bin/bash' }).toString();
  } catch { return ''; }
}

// LO QUE EJECUTA OTRO CÓDIGO NO ES HUÉRFANO (2026-12-12): el barrido nocturno lo lanza su servicio, excelencia-delta el
// hook pre-commit, runtime-coverage va en el bundle y oido/comun.js lo requieren otras varas. Marcarlas «candidatas a
// poda» llenaba la lista de falsos y escondía las de verdad. Cuenta como llamador una línea de CÓDIGO (no comentario)
// de scripts/ o de los hooks que nombre el archivo, o una cadena de package.json (`check:guards` llama a tres).
function textoDelCodigoQueLlama() {
  const lineas = [];
  const recorrer = (directorio) => {
    if (!fs.existsSync(directorio)) return;
    for (const entrada of fs.readdirSync(directorio, { withFileTypes: true })) {
      const ruta = path.join(directorio, entrada.name);
      if (entrada.isDirectory()) { if (!/node_modules|__pycache__/.test(entrada.name)) recorrer(ruta); continue; }
      if (!/\.(js|sh|py|html)$/.test(entrada.name) && !/^[\w-]+$/.test(entrada.name)) continue;
      const relativa = path.relative(RAIZ_DEL_PROYECTO, ruta);
      for (const linea of fs.readFileSync(ruta, 'utf8').split('\n')) {
        if (/^\s*(\*|\/\/|#|\/\*)/.test(linea)) continue;
        lineas.push(`${relativa}\t${linea}`);
      }
    }
  };
  recorrer(path.join(RAIZ_DEL_PROYECTO, 'scripts'));
  return lineas;
}

function llamadaPorOtroCodigo(rutaRelativa, lineasDeCodigo) {
  // Con extensión (`node scripts/x.js`) o sin ella: `require('./x')` y `from x import` también llaman.
  const sinExtension = path.basename(rutaRelativa).replace(/\.(js|py)$/, '');
  const nombrada = new RegExp(`(^|[^\\w-])${sinExtension.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.(js|py)|$|[^\\w-])`);
  return lineasDeCodigo.some((linea) => nombrada.test(linea.split('\t').slice(1).join('\t')) && !linea.startsWith(`${rutaRelativa}\t`)
    && !linea.startsWith('scripts/herramientas-indice.json') && !linea.startsWith('scripts/varas-podadas.json'));
}

function fechasDeUltimoCambio(varas) {
  // Una sola pasada de git para todas: pedir la fecha archivo a archivo cuesta 270 procesos.
  const fechaDeCadaArchivo = new Map();
  const salida = execSync('git log --name-only --format=%x00%ad --date=short -- scripts',
    { cwd: RAIZ_DEL_PROYECTO, maxBuffer: 64 * 1024 * 1024 }).toString();
  let fechaEnCurso = '';
  for (const linea of salida.split('\n')) {
    if (linea.startsWith('\0')) { fechaEnCurso = linea.slice(1).trim(); continue; }
    const ruta = linea.trim();
    if (ruta && !fechaDeCadaArchivo.has(ruta)) fechaDeCadaArchivo.set(ruta, fechaEnCurso);
  }
  const fechas = new Map();
  for (const vara of varas) fechas.set(vara, fechaDeCadaArchivo.get(vara) || '');
  return fechas;
}

function construirIndice() {
  const varas = listarVaras();
  const aliasDeCadaArchivo = aliasPorArchivo();
  const documentacion = textoDeLosDocumentos();
  const fechas = fechasDeUltimoCambio(varas);
  const lineasDeCodigo = textoDelCodigoQueLlama();

  return varas.map(rutaRelativa => {
    const cabecera = interpretarCabecera(leerCabecera(rutaRelativa));
    const nombreDeArchivo = path.basename(rutaRelativa);
    const alias = aliasDeCadaArchivo.get(rutaRelativa) || [];
    const citadaEnDocumentacion = documentacion.includes(nombreDeArchivo);
    const familia = path.dirname(rutaRelativa).replace(/^scripts\//, '');

    let estado = cabecera.estado;
    // Huérfana = nadie la puede invocar por alias y nadie la nombra en la documentación. No está
    // rota: está invisible, que para el coste de una sesión es lo mismo.
    // Los LECTORES se exceptúan: por diseño no tienen alias propio — los invoca `npm run censo
    // -- --lectores=<nombre>`, que es justamente el camino barato que queremos premiar.
    const esLector = familia === 'eval/lectores';
    const enUnaCadena = aliasDeCadaArchivo.has(rutaRelativa);
    if (estado === 'viva' && alias.length === 0 && !citadaEnDocumentacion && !esLector && !enUnaCadena
        && !llamadaPorOtroCodigo(rutaRelativa, lineasDeCodigo)) estado = 'huerfana';

    return {
      ruta: rutaRelativa,
      familia,
      nombre: cabecera.nombre || nombreDeArchivo,
      pregunta: cabecera.pregunta,
      comando: esLector
        ? `npm run censo -- --lectores=${path.basename(rutaRelativa, '.js')}`
        : (alias.length ? `npm run ${alias[0]}` : (cabecera.ejemplosDeUso[0] || `node ${rutaRelativa}`)),
      alias,
      ejemplos: cabecera.ejemplosDeUso,
      estado,
      ultimoCambio: fechas.get(rutaRelativa) || '',
      // Lo que busca `npm run que`: nombre de archivo, título, pregunta y cabecera entera.
      textoBuscable: `${rutaRelativa} ${cabecera.nombre} ${cabecera.pregunta} ${cabecera.cuerpo}`.toLowerCase(),
    };
  });
}

function componerMarkdown(indice) {
  const vivas = indice.filter(vara => vara.estado === 'viva');
  const huerfanas = indice.filter(vara => vara.estado === 'huerfana');
  const superadas = indice.filter(vara => vara.estado === 'superada');

  const lineas = [];
  lineas.push('# Índice de herramientas');
  lineas.push('');
  lineas.push('> GENERADO por `npm run docs:herramientas` desde la cabecera de cada vara.');
  lineas.push('> No lo edites a mano: arregla la cabecera del script y regenera.');
  lineas.push('>');
  lineas.push('> **Para buscar, no leas este archivo: pregunta.** `npm run que "el bajo suena vacío"`');
  lineas.push('> devuelve los comandos que responden a ese síntoma, que es lo que cuesta encontrar.');
  lineas.push('');
  lineas.push(`**${indice.length} varas**: ${vivas.length} vivas, ${huerfanas.length} huérfanas ` +
    `(sin alias ni mención en docs), ${superadas.length} declaradas superadas por su propia cabecera.`);
  lineas.push('');
  lineas.push('Antes de escribir una vara nueva: búscala aquí. La medición del 2026-09-21 que motivó');
  lineas.push('este índice encontró cien varas nuevas en dos meses y casi ninguna pregunta nueva.');
  lineas.push('');
  // Las podadas no están en el árbol, pero su pregunta sigue en `scripts/varas-podadas.json` y `npm run que` la encuentra.
  const rutaDeLasPodadas = path.join(RAIZ_DEL_PROYECTO, 'scripts', 'varas-podadas.json');
  const podadas = fs.existsSync(rutaDeLasPodadas) ? JSON.parse(fs.readFileSync(rutaDeLasPodadas, 'utf8')) : [];
  if (podadas.length) {
    lineas.push(`**${podadas.length} podadas** (\`scripts/varas-podadas.json\`): sin uso en un mes, sin llamadores ni mención en la`);
    lineas.push('documentación. `npm run que` las sigue encontrando y dice con qué `git show` se recuperan.');
    lineas.push('');
  }

  const familias = [...new Set(vivas.map(vara => vara.familia))].sort();
  for (const familia of familias) {
    const deLaFamilia = vivas.filter(vara => vara.familia === familia);
    lineas.push(`## ${familia} (${deLaFamilia.length})`);
    lineas.push('');
    lineas.push('| Comando | Responde a | Último cambio |');
    lineas.push('| --- | --- | --- |');
    for (const vara of deLaFamilia.sort((a, b) => a.comando.localeCompare(b.comando))) {
      const pregunta = (vara.pregunta || vara.nombre).replace(/\|/g, '\\|').slice(0, 180);
      lineas.push(`| \`${vara.comando}\` | ${pregunta} | ${vara.ultimoCambio} |`);
    }
    lineas.push('');
  }

  if (huerfanas.length) {
    lineas.push('## Huérfanas — candidatas a poda');
    lineas.push('');
    lineas.push('Sin alias en `package.json` y sin una sola mención en la documentación: nadie puede');
    lineas.push('encontrarlas, así que su trabajo se rehace desde cero cada vez. Cada una es una');
    lineas.push('decisión pendiente: **darle alias** (si responde a una pregunta viva), **portarla a');
    lineas.push('lector** del arnés, o **archivarla** (git la guarda; borrarla no pierde nada).');
    lineas.push('');
    lineas.push('| Archivo | Parece responder a | Último cambio |');
    lineas.push('| --- | --- | --- |');
    for (const vara of huerfanas.sort((a, b) => (a.ultimoCambio || '').localeCompare(b.ultimoCambio || ''))) {
      const pregunta = (vara.pregunta || vara.nombre || '—').replace(/\|/g, '\\|').slice(0, 150);
      lineas.push(`| \`${vara.ruta}\` | ${pregunta} | ${vara.ultimoCambio} |`);
    }
    lineas.push('');
  }

  if (superadas.length) {
    lineas.push('## Superadas por su propia cabecera');
    lineas.push('');
    lineas.push('Ellas mismas dicen quién las sucedió. Si el sucesor cubre el caso, sobran.');
    lineas.push('');
    for (const vara of superadas) {
      lineas.push(`- \`${vara.ruta}\` — ${(vara.pregunta || vara.nombre).slice(0, 150)}`);
    }
    lineas.push('');
  }

  return lineas.join('\n');
}

function principal() {
  const soloComprobar = process.argv.includes('--check');
  const indice = construirIndice();
  const markdown = componerMarkdown(indice);
  const json = JSON.stringify(indice, null, 1);

  if (soloComprobar) {
    const markdownEnDisco = fs.existsSync(RUTA_DEL_INDICE_MARKDOWN)
      ? fs.readFileSync(RUTA_DEL_INDICE_MARKDOWN, 'utf8') : '';
    // Sin la columna de fecha (y sin orden, que en las huérfanas sale de la fecha): la fecha es la del
    // último commit de cada vara, así que CUALQUIER commit en scripts/ dejaba el índice «rancio» justo
    // después de regenerarlo —el commit cambia la fecha que acaba de escribir— y check se ponía rojo
    // solo. Lo que el guardián vigila es que no falte ni sobre una vara y que su pregunta esté al día.
    const sinFechas = (texto) => texto.split('\n').map((linea) => linea.replace(/\|\s*(\d{4}-\d{2}-\d{2})?\s*\|\s*$/, '|').trimEnd())
      .filter(Boolean).sort().join('\n');
    if (sinFechas(markdownEnDisco) !== sinFechas(markdown)) {
      console.error('✗ docs/HERRAMIENTAS.md está rancio. Regenera con: npm run docs:herramientas');
      process.exit(1);
    }
    console.log(`✓ índice de herramientas al día (${indice.length} varas)`);
    return;
  }

  fs.writeFileSync(RUTA_DEL_INDICE_MARKDOWN, markdown);
  fs.writeFileSync(RUTA_DEL_INDICE_JSON, json);
  const cuenta = estado => indice.filter(vara => vara.estado === estado).length;
  console.log(`✓ docs/HERRAMIENTAS.md — ${indice.length} varas ` +
    `(${cuenta('viva')} vivas, ${cuenta('huerfana')} huérfanas, ${cuenta('superada')} superadas)`);
  console.log('✓ scripts/herramientas-indice.json — lo consulta `npm run que`');
}

principal();

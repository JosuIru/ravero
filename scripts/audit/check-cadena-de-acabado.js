#!/usr/bin/env node
/**
 * CADENA DE ACABADO — el orden de las pasadas que retocan cada clip, declarado y vigilado (2026-10-06)
 * ================================================================================================
 * Después de que un generador escribe un clip, el embudo `window.refreshAutoDjManagedClipMidi`
 * (refresh-managed-clip-midi.js) le pasa ~55 retoques: fraseo, acento, FuerteEsAcorde, período del
 * solista, registro por rol, digitación, registro negociado, red de semitonos, rubato… Su ORDEN es la
 * política —quién gana cuando dos tocan lo mismo— y hasta hoy solo estaba escrito en comentarios
 * ("va ANTES del período"). El propio código confiesa el coste: "Perseguirlo pase por pase es el juego
 * perdido de siempre" (la red final de semitonos existe porque un paso posterior volvía a pegar voces).
 *
 * Este guardián extrae del embudo la secuencia REAL de pasadas, estima cuáles escriben ALTURAS (un
 * `.pitch =`, una nota nueva con `pitch:` propio) y la compara con `cadena-de-acabado.json`:
 *   ✗ el orden cambió, o hay una pasada nueva sin declarar          → decídelo y --update
 *   ✗ una pasada declarada sin alturas empezó a escribirlas          → ¿a propósito? --update
 *   ✗ una pasada escribe alturas DESPUÉS de RegistroNegociado sin motivo declarado: se salta el
 *     registro negociado y la red final de semitonos, que se escribieron para ser lo último.
 * Los motivos que empiezan por "PENDIENTE" se avisan sin bloquear: es deuda con nombre.
 *
 * La detección de alturas es HEURÍSTICA (grep sobre el cuerpo de la función o del módulo): puede dar
 * un falso positivo; el remedio es declararlo en el JSON, no apagar el guardián.
 *
 *   npm run check:cadenaacabado            # comprobar
 *   npm run check:cadenaacabado -- --update   # congelar el estado actual (conserva los motivos)
 *   npm run check:cadenaacabado -- --update --forzar   # … aunque SUBAN las pasadas que escriben alturas
 *
 * EL TOPE DE LAS QUE ESCRIBEN ALTURAS (2026-11-05, auditoría: «el problema de fondo sigue siendo escribir y luego
 * corregir»). El 10-23 la partitura vertical se propuso bajar de 27 pasadas que mueven notas a ≤3 por género; el
 * 11-05 eran 32: cada queja de oído se arregló con otra pasada al final, porque `--update` lo aceptaba todo. Ahora
 * `--update` NO congela una cadena con más pasadas de altura que la declarada: la pasada nueva entra retirando otra
 * (o pasándola a comprobar). `--forzar` existe, como en check:tamano, para hacerlo a sabiendas y contarlo en el commit.
 *
 * EL TOPE DE LA CADENA ENTERA (2026-12-17, el usuario: «congela la cadena en 80»). El tope de alturas no frenaba las demás:
 * de 65 pasadas el 10-23 a 80 el 12-17. Ahora ENTRA UNA, SALE UNA: por encima de TOPE_DE_PASADAS falla la comprobación y
 * falla `--update`, y `--forzar` NO lo salta. La única manera de subirlo es cambiar el número aquí, a la vista en el commit.
 * El tope no serviría si una pasada pudiera esconderse, y ya había escondidas: las que no empiezan por `if (resultado`
 * (BLOQUES_SIN_CONTAR) y las que van de segunda llamada dentro de una pasada ajena (LLAMADAS_SIN_CONTAR). Quedan
 * congeladas tal como están; una nueva es un fallo. Al retirar una, se quita de aquí.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const EMBUDO = 'src/autodj/refresh-managed-clip-midi.js';
const TABLA = path.join(__dirname, 'cadena-de-acabado.json');
const ULTIMO_ESCRITOR_DECLARADO = 'RegistroNegociado.aplicar';
const TOPE_DE_PASADAS = 78;   // 12-18: 80 → 78, retiradas DisonanciaExpresiva y repartirRegistroPorRol. El tope solo baja.
// Pliegue al atril, colchón de banda que esquiva, articulación del bajo y la voz callada en el pasaje.
const BLOQUES_SIN_CONTAR = 4;
const LLAMADAS_SIN_CONTAR = new Set([
  // Pasadas de verdad, metidas en el bloque de otra: deuda congelada.
  'PeriodoDelSolista.aplicarAcompanamiento', 'FalsetaDelTechno.asentarEnElPuntoUnico', 'FuerteEsAcorde.escucharAlRiff',
  'VoicingAbiertoEnElGrave.abrirAlColocar', 'ElectronicaQuePulsa.vaciarLaNave', 'ElectronicaQuePulsa.cantarLaToplineDeTrance',
  // Sí cuentan entre las 80, pero la tabla las nombra por otro lado (encabezado anterior o línea siguiente).
  'applyClaveAccentsToClipNotes.cederElLadoContrarioDelClip', 'celtaMeter.limpiarClipEn58',
  'AcabadoFraseoYDinamica.callarElCompasDelPeriodo', 'EnsembleListening.avisarALosQueEscuchan',
  // Consulta, no retoca.
  'ClipOwnership.esClipDelMotor',
]);

const ESCRIBE_ALTURA = /\.pitch\s*[-+*]?=(?!=)|\bpitch\s*:\s*(?!\s*(?:\w+)\.pitch\s*[,}])/;
const sinComentarios = (texto) => texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

let archivosDeSrc = null;
function todosLosArchivos(carpeta = path.join(RAIZ, 'src')) {
  if (archivosDeSrc && carpeta === path.join(RAIZ, 'src')) return archivosDeSrc;
  const lista = [];
  for (const entrada of fs.readdirSync(carpeta, { withFileTypes: true })) {
    const ruta = path.join(carpeta, entrada.name);
    if (entrada.isDirectory()) lista.push(...todosLosArchivos(ruta));
    else if (entrada.name.endsWith('.js')) lista.push(ruta);
  }
  if (carpeta === path.join(RAIZ, 'src')) archivosDeSrc = lista;
  return lista;
}

// El cuerpo de `function nombre(` por conteo de llaves, en el primer archivo de src/ que la defina.
function cuerpoDeFuncion(nombre) {
  for (const archivo of todosLosArchivos()) {
    const codigo = fs.readFileSync(archivo, 'utf8');
    const inicio = codigo.search(new RegExp(`function\\s+${nombre}\\s*\\(`));
    if (inicio < 0) continue;
    let profundidad = 0;
    for (let indice = codigo.indexOf('{', inicio); indice < codigo.length; indice += 1) {
      if (codigo[indice] === '{') profundidad += 1;
      else if (codigo[indice] === '}' && --profundidad === 0) return codigo.slice(inicio, indice + 1);
    }
  }
  return null;
}

function moduloDe(espacio) {
  for (const archivo of todosLosArchivos()) {
    const codigo = fs.readFileSync(archivo, 'utf8');
    if (new RegExp(`window\\.${espacio}\\s*=`).test(codigo)) return codigo;
  }
  return null;
}

function extraerPasadas() {
  const lineas = fs.readFileSync(path.join(RAIZ, EMBUDO), 'utf8').split('\n');
  const inicio = lineas.findIndex((linea) => /window\.refreshAutoDjManagedClipMidi\s*=/.test(linea));
  const pasadas = [];
  let encabezado = '';
  for (let indice = inicio; indice < lineas.length; indice += 1) {
    const linea = lineas[indice];
    const titulo = linea.match(/^\s{4}\/\/ ([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9 ·\-]{6,}?)(?: \(|[.:]|$)/);
    if (titulo) encabezado = titulo[1].trim();
    if (!/^ {4}if \(resultado/.test(linea)) continue;
    let bloque = linea;
    let fin = indice;
    if (/\{\s*$/.test(linea) || !/\}\s*$/.test(linea)) {
      while (fin < lineas.length - 1 && !/^ {4}\}/.test(lineas[fin])) { fin += 1; bloque += '\n' + lineas[fin]; }
    }
    const codigo = sinComentarios(bloque);
    const delEspacio = codigo.match(/window\.([A-Z][A-Za-z]+)\.(\w+)\(/);
    const local = codigo.match(/\b([a-z][A-Za-z0-9]+)\(\s*clip\b/);
    let nombre;
    let fuente;
    if (delEspacio) { nombre = `${delEspacio[1]}.${delEspacio[2]}`; fuente = moduloDe(delEspacio[1]); }
    else if (local) { nombre = local[1]; fuente = cuerpoDeFuncion(local[1]); }
    else { nombre = `en línea: ${encabezado || 'sin encabezado'}`; fuente = bloque; }
    pasadas.push({ nombre, linea: indice + 1, escribeAltura: ESCRIBE_ALTURA.test(sinComentarios(fuente || bloque)) });
  }
  return pasadas;
}

// Lo que retoca el clip sin salir en la cuenta de extraerPasadas: bloques de primer nivel con otra forma, y llamadas que
// reciben el clip y no dan nombre a ninguna pasada. Solo desde que el generador ha escrito (`const resultado =`).
function extraerLoQueNoSeCuenta(pasadas) {
  const lineas = fs.readFileSync(path.join(RAIZ, EMBUDO), 'utf8').split('\n');
  const inicio = lineas.findIndex((linea) => /window\.refreshAutoDjManagedClipMidi\s*=/.test(linea));
  const desde = lineas.findIndex((linea, indice) => indice > inicio && /^ {4}const resultado\s*=/.test(linea)) + 1;
  const hasta = lineas.findIndex((linea, indice) => indice > desde && /^ {4}return resultado;/.test(linea));
  if (inicio < 0 || desde < 1 || hasta < 0) throw new Error(`no encuentro el embudo en ${EMBUDO}`);
  const codigo = sinComentarios(lineas.slice(desde, hasta).join('\n'));
  const bloques = codigo.split('\n').filter((linea) => /^ {4}[^\s})]/.test(linea)
    && !/^ {4}(if \(resultado|const |let )/.test(linea));
  const contadas = new Set(pasadas.map((pasada) => pasada.nombre));
  const llamadas = new Set();
  for (const [, espacio, funcion] of codigo.matchAll(/window\.([A-Za-z]\w*)(?:\?)?\.(\w+)(?:\?\.)?\(\s*clip\b/g)) llamadas.add(`${espacio}.${funcion}`);
  // `if(clip)` o `typeof(clip)` escritos sin espacio no son llamadas (revisión cruzada 12-18): fuera las palabras reservadas.
  const PALABRAS_RESERVADAS = new Set(['if', 'while', 'for', 'switch', 'return', 'typeof', 'catch', 'function', 'await', 'void', 'delete', 'new']);
  for (const [, funcion] of codigo.matchAll(/(?<![\w.])([a-z]\w*)\(\s*clip\s*[,)]/g)) if (!PALABRAS_RESERVADAS.has(funcion)) llamadas.add(funcion);
  return { bloques, llamadas: [...llamadas].filter((nombre) => !contadas.has(nombre)) };
}

function fallosDelTope(pasadas) {
  const fallos = [];
  if (pasadas.length > TOPE_DE_PASADAS) {
    fallos.push(`TOPE: ${pasadas.length} pasadas y la cadena está congelada en ${TOPE_DE_PASADAS}. Entra una, sale una: retira o funde otra (--forzar no lo salta)`);
  }
  const { bloques, llamadas } = extraerLoQueNoSeCuenta(pasadas);
  if (bloques.length > BLOQUES_SIN_CONTAR) {
    fallos.push(`TOPE: ${bloques.length} bloques del embudo no empiezan por «if (resultado» y se escapan de la cuenta (había ${BLOQUES_SIN_CONTAR}): escríbelo como las demás pasadas`);
  }
  const escondidas = llamadas.filter((nombre) => !LLAMADAS_SIN_CONTAR.has(nombre));
  if (escondidas.length) {
    fallos.push(`TOPE: ${escondidas.join(', ')} recibe el clip dentro de otra pasada y no se cuenta: dale su propio «if (resultado»`);
  }
  return fallos;
}

function main() {
  const pasadas = extraerPasadas();
  const fallosDeTope = fallosDelTope(pasadas);
  const declarada = fs.existsSync(TABLA) ? JSON.parse(fs.readFileSync(TABLA, 'utf8')) : [];
  const motivoDe = new Map(declarada.map((pasada) => [pasada.nombre, pasada.motivoTrasElRegistro]));
  const indiceDelRegistro = pasadas.findIndex((pasada) => pasada.nombre === ULTIMO_ESCRITOR_DECLARADO);

  if (process.argv.includes('--update')) {
    if (fallosDeTope.length) {
      for (const fallo of fallosDeTope) console.log(`✗ ${fallo}`);
      process.exit(1);
    }
    const alturasDeclaradas = declarada.filter((pasada) => pasada.escribeAltura).length;
    const alturasReales = pasadas.filter((pasada) => pasada.escribeAltura).length;
    if (declarada.length && alturasReales > alturasDeclaradas && !process.argv.includes('--forzar')) {
      const nuevas = pasadas.filter((pasada) => pasada.escribeAltura && !declarada.some((fila) => fila.nombre === pasada.nombre && fila.escribeAltura));
      console.log(`✗ TOPE: las pasadas que escriben alturas suben de ${alturasDeclaradas} a ${alturasReales} (${nuevas.map((pasada) => pasada.nombre).join(', ')}).`);
      console.log('  Una corrección nueva entra RETIRANDO otra o pasándola a comprobar (PLAN-PARTITURA-VERTICAL §1.8).');
      console.log('  Si es a sabiendas: --update --forzar, y dilo en el commit.');
      process.exit(1);
    }
    const tabla = pasadas.map((pasada, indice) => {
      const fila = { nombre: pasada.nombre, escribeAltura: pasada.escribeAltura };
      const motivo = motivoDe.get(pasada.nombre);
      if (motivo) fila.motivoTrasElRegistro = motivo;
      else if (indice > indiceDelRegistro && pasada.escribeAltura) {
        fila.motivoTrasElRegistro = 'PENDIENTE: escribe alturas después del registro negociado y de la red de semitonos sin declarar por qué (hallazgo 2026-10-06)';
      }
      return fila;
    });
    fs.writeFileSync(TABLA, JSON.stringify(tabla, null, 2) + '\n');
    console.log(`✓ cadena de acabado congelada: ${tabla.length} pasadas en ${path.relative(RAIZ, TABLA)}`);
    return;
  }

  const fallos = [...fallosDeTope];
  const avisos = [];
  const nombresReales = pasadas.map((pasada) => pasada.nombre).join('\n');
  const nombresDeclarados = declarada.map((pasada) => pasada.nombre).join('\n');
  if (nombresReales !== nombresDeclarados) {
    const declarados = new Set(declarada.map((pasada) => pasada.nombre));
    const reales = new Set(pasadas.map((pasada) => pasada.nombre));
    const nuevas = pasadas.filter((pasada) => !declarados.has(pasada.nombre)).map((pasada) => `${pasada.nombre} (${EMBUDO}:${pasada.linea})`);
    const quitadas = declarada.filter((pasada) => !reales.has(pasada.nombre)).map((pasada) => pasada.nombre);
    fallos.push('el orden de la cadena no es el declarado'
      + (nuevas.length ? `\n      nuevas: ${nuevas.join(', ')}` : '')
      + (quitadas.length ? `\n      quitadas: ${quitadas.join(', ')}` : '')
      + (!nuevas.length && !quitadas.length ? '\n      (mismas pasadas, otro orden: quién gana a quién ha cambiado)' : ''));
  }
  const declaradaPorNombre = new Map(declarada.map((pasada) => [pasada.nombre, pasada]));
  pasadas.forEach((pasada, indice) => {
    const fila = declaradaPorNombre.get(pasada.nombre);
    if (fila && pasada.escribeAltura && !fila.escribeAltura) fallos.push(`${pasada.nombre} (${EMBUDO}:${pasada.linea}) ahora escribe alturas y estaba declarada sin ellas`);
    if (indice > indiceDelRegistro && pasada.escribeAltura) {
      const motivo = fila && fila.motivoTrasElRegistro;
      if (!motivo) fallos.push(`${pasada.nombre} (${EMBUDO}:${pasada.linea}) escribe alturas después de ${ULTIMO_ESCRITOR_DECLARADO} sin motivo declarado`);
      else if (/^PENDIENTE/.test(motivo)) avisos.push(`${pasada.nombre} — ${motivo}`);
    }
  });

  for (const aviso of avisos) console.log(`  ⚠ ${aviso}`);
  if (fallos.length) {
    console.log(`✗ CADENA DE ACABADO (${EMBUDO}):`);
    for (const fallo of fallos) console.log(`    ${fallo}`);
    console.log('  Si es deliberado: npm run check:cadenaacabado -- --update, y declara en cadena-de-acabado.json');
    console.log('  el motivoTrasElRegistro de cada pasada que escriba alturas después del registro negociado.');
    process.exit(1);
  }
  console.log(`✓ cadena de acabado: ${pasadas.length} de ${TOPE_DE_PASADAS} pasadas en el orden declarado, ${pasadas.filter((pasada) => pasada.escribeAltura).length} escriben alturas (tope)${avisos.length ? ` (${avisos.length} pendientes de declarar)` : ''}`);
}

main();

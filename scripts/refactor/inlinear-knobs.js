#!/usr/bin/env node
/**
 * INLINEAR KNOBS MADUROS — quitar el interruptor cuyo A/B ya se ganó, sin cambiar una nota (2026-10-06)
 * ================================================================================================
 * `npm run knobs` cuenta ~800 knobs MADUROS: nadie los toca hace más de 21 días y tienen un solo
 * default. Cada uno duplica el espacio de configuraciones que nadie prueba en combinación. Esto los
 * inlinea con el AST (acorn), no con sed: `X !== false && cond` pasa a `cond`, y no a `true && cond`,
 * que es peor que el knob.
 *
 * Semántica: un knob maduro vale `undefined` en producción, así que cada comparación tiene un valor
 * fijo (`window.X !== false` → true). Ese valor sube por el árbol mientras la simplificación sea EXACTA:
 *   !k                         → se niega
 *   k && E  /  k || E          → E, o el literal que absorbe (k a la izquierda: E no llega a evaluarse)
 *   E && k  /  E || k          → E SOLO en contexto booleano (if, ternario, !, otro &&/||)
 *   if (k) A else B            → A o B (sin llaves si el bloque no declara let/const/class/function)
 *   k ? A : B                  → A o B
 * Cualquier otro contexto (asignación, argumento, return de un literal…) ABORTA el knob entero.
 *
 * TODO O NADA por knob: si una sola aparición aborta, ese knob no se toca en ningún archivo. Un knob
 * inlineado a medias funcionaría en unos sitios y no en otros: el INCOHERENTE que el censo persigue.
 *
 * Se EXCLUYEN (no son "maduros" de verdad aunque el censo lo diga):
 *   · los que alguien ASIGNA (`window.X =`, `X:` en una tabla de presets): son mandos de runtime;
 *   · los que se leen de otra forma (typeof, ??, Number(window.X), window['X']…): el censo solo ve ===/!==;
 *   · los que nombran scripts/ (una vara con --knobs o --control los usa para atribuir), index.html,
 *     docs/usuario/ o web-deploy/.
 *
 * Uso:
 *   node scripts/refactor/inlinear-knobs.js                       # simulacro: qué haría y qué excluye
 *   node scripts/refactor/inlinear-knobs.js --aplicar --archivos=src/autodj/band-composer.js
 *   node scripts/refactor/inlinear-knobs.js --aplicar --max=50
 *   node scripts/refactor/inlinear-knobs.js --dias=30 --proteger=lista.txt   # más prudente; lista = nombres a no tocar
 *   node scripts/refactor/inlinear-knobs.js --literal                        # lo no simplificable, por su valor fijo
 * Después: huella idéntica (`node scripts/eval/clip-midi-fingerprint.js`), `npm run check:paralelo`.
 * Los comentarios "Knob: window.X = false" que quedan rancios los lista al final: se arreglan a mano.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const acorn = require('acorn');

const RAIZ = path.resolve(__dirname, '..', '..');
const argumento = (nombre, defecto) => {
  const hallado = process.argv.find((a) => a.startsWith(`--${nombre}=`));
  return hallado ? hallado.slice(nombre.length + 3) : defecto;
};
const APLICAR = process.argv.includes('--aplicar');
const LITERAL = process.argv.includes('--literal');
const ARCHIVOS_PEDIDOS = argumento('archivos', '').split(',').map((a) => a.trim()).filter(Boolean);
const MAXIMO = Number(argumento('max', 'Infinity'));

function censoDeMaduros() {
  const salida = execFileSync('node', [path.join(RAIZ, 'scripts/audit/censo-de-knobs.js'), '--json'], { cwd: RAIZ, maxBuffer: 64 << 20 });
  const datos = JSON.parse(salida.toString());
  const lista = Array.isArray(datos) ? datos : (datos.censo || datos.knobs || []);
  // --dias=N: más exigente que el MADURO del censo (21 días). El plan de saneamiento pide 30.
  const diasMinimos = Number(argumento('dias', '0')) || 0;
  return lista.filter((knob) => knob.veredicto === 'MADURO' && knob.defaults.length === 1
    && (!diasMinimos || (knob.diasSinTocar !== null && knob.diasSinTocar >= diasMinimos)));
}

// Todo el texto donde un nombre puede tener otro uso que el de knob.
function textoDeFuera() {
  // Los BASELINES de los guardianes no son usos: globals-baseline.json es el censo de TODOS los window.* y nombraba
  // 574 de los 594 knobs maduros, que salían «nombrados fuera» y nunca se proponían (2026-10-13). Lo mismo los
  // índices generados. Una vara que de verdad use el knob (--knobs, --control) sigue excluyéndolo.
  const salida = execFileSync('git', ['grep', '-I', '-h', '-E', '[A-Z][A-Z0-9_]{3,}', '--', 'scripts', 'index.html', 'docs/usuario', 'web-deploy', 'mando',
    ':!scripts/audit/*baseline*.json', ':!scripts/herramientas-indice.json'],
    { cwd: RAIZ, maxBuffer: 256 << 20 }).toString();
  return salida;
}

function parsear(codigo) {
  return acorn.parse(codigo, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowHashBang: true });
}

// Recorre el árbol anotando el padre de cada nodo.
function conPadres(arbol) {
  const padres = new Map();
  const pila = [arbol];
  while (pila.length) {
    const nodo = pila.pop();
    for (const clave of Object.keys(nodo)) {
      const valor = nodo[clave];
      const hijos = Array.isArray(valor) ? valor : [valor];
      for (const hijo of hijos) {
        if (hijo && typeof hijo.type === 'string') { padres.set(hijo, nodo); pila.push(hijo); }
      }
    }
  }
  return padres;
}

const esLiteralBooleano = (nodo) => nodo && nodo.type === 'Literal' && typeof nodo.value === 'boolean';
const esWindowX = (nodo, nombre) => nodo && nodo.type === 'MemberExpression' && !nodo.computed
  && nodo.object.type === 'Identifier' && nodo.object.name === 'window' && nodo.property.name === nombre;

// La comparación `window.X ===|!== true|false` (en cualquier orden) y su valor con X undefined.
function comparacionesDe(arbol, nombre) {
  const halladas = [];
  const pila = [arbol];
  while (pila.length) {
    const nodo = pila.pop();
    if (nodo.type === 'BinaryExpression' && ['===', '!==', '==', '!='].includes(nodo.operator)) {
      const [ventana, literal] = esWindowX(nodo.left, nombre) ? [nodo.left, nodo.right] : [nodo.right, nodo.left];
      if (esWindowX(ventana, nombre) && esLiteralBooleano(literal)) {
        const igual = undefined === literal.value;   // siempre false: undefined no es true ni false
        halladas.push({ nodo, valor: nodo.operator.startsWith('=') ? igual : !igual });
      }
    }
    for (const clave of Object.keys(nodo)) {
      const valor = nodo[clave];
      for (const hijo of (Array.isArray(valor) ? valor : [valor])) if (hijo && typeof hijo.type === 'string') pila.push(hijo);
    }
  }
  return halladas;
}

function enContextoBooleano(nodo, padres) {
  const padre = padres.get(nodo);
  if (!padre) return false;
  if ((padre.type === 'IfStatement' || padre.type === 'WhileStatement' || padre.type === 'ConditionalExpression') && padre.test === nodo) return true;
  if (padre.type === 'UnaryExpression' && padre.operator === '!') return true;
  if (padre.type === 'LogicalExpression' && padre.operator !== '??') return enContextoBooleano(padre, padres);
  return false;
}

const DECLARA = (sentencia) => sentencia.type === 'VariableDeclaration' && sentencia.kind !== 'var'
  || sentencia.type === 'ClassDeclaration' || sentencia.type === 'FunctionDeclaration';

// Los nombres que liga un patrón de declaración (a, {a, b: c}, [a, ...b], a = 1).
function nombresDelPatron(patron, salida) {
  if (!patron) return salida;
  if (patron.type === 'Identifier') salida.push(patron.name);
  else if (patron.type === 'ObjectPattern') for (const propiedad of patron.properties) nombresDelPatron(propiedad.type === 'RestElement' ? propiedad.argument : propiedad.value, salida);
  else if (patron.type === 'ArrayPattern') for (const elemento of patron.elements) nombresDelPatron(elemento, salida);
  else if (patron.type === 'RestElement') nombresDelPatron(patron.argument, salida);
  else if (patron.type === 'AssignmentPattern') nombresDelPatron(patron.left, salida);
  return salida;
}

// Sitios donde cualquier expresión entra sin paréntesis: la expresión sustituida es ella entera.
function sitioSinPrecedencia(nodo, padres) {
  const padre = padres.get(nodo);
  if (!padre) return false;
  switch (padre.type) {
    case 'VariableDeclarator': return padre.init === nodo;
    case 'AssignmentExpression': return padre.right === nodo;
    case 'IfStatement': case 'WhileStatement': case 'DoWhileStatement': return padre.test === nodo;
    case 'ReturnStatement': case 'ExpressionStatement': return true;
    case 'CallExpression': case 'NewExpression': return padre.arguments.includes(nodo);
    case 'ArrayExpression': return true;
    case 'Property': return padre.value === nodo;
    case 'ArrowFunctionExpression': return padre.body === nodo && nodo.type !== 'ObjectExpression';
    default: return false;
  }
}

const SALIDAS = new Set(['ReturnStatement', 'ThrowStatement', 'BreakStatement', 'ContinueStatement']);
function saleSiempre(sentencia) {
  if (SALIDAS.has(sentencia.type)) return true;
  return sentencia.type === 'BlockStatement' && sentencia.body.length > 0 && SALIDAS.has(sentencia.body[sentencia.body.length - 1].type);
}

// El texto que sustituye a una sentencia `if` resuelta.
function textoDeRama(codigo, rama, sentenciaIf, contenedor) {
  if (!rama) return '';
  if (rama.type !== 'BlockStatement') return codigo.slice(rama.start, rama.end);
  // Una rama que declara let/const/class/function necesita sus llaves; un `{ … }` suelto en mitad de
  // la función se lee peor que el knob: se aborta…
  // …SALVO (2026-10-17, los 126 maduros que quedaban abortaban todos aquí) que la rama solo declare let/const y
  // ninguno de esos nombres aparezca en el resto del bloque que la contiene: entonces subir la declaración un nivel
  // no puede sombrear nada ni crear una zona muerta nueva, y la rama se deja sin llaves.
  if (rama.body.some(DECLARA)) {
    if (!contenedor || !['BlockStatement', 'Program', 'SwitchCase'].includes(contenedor.type)) return null;
    if (rama.body.some((sentencia) => DECLARA(sentencia) && sentencia.type !== 'VariableDeclaration')) return null;
    const nombres = [];
    for (const sentencia of rama.body) if (sentencia.type === 'VariableDeclaration') for (const declaracion of sentencia.declarations) nombresDelPatron(declaracion.id, nombres);
    const resto = (codigo.slice(contenedor.start, sentenciaIf.start) + codigo.slice(sentenciaIf.end, contenedor.end))
      .replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    if (nombres.some((nombre) => new RegExp(`(^|[^\\w$.])${nombre.replace(/\$/g, '\\$')}(?![\\w$])`).test(resto))) return null;
    if (!rama.body.length) return '';
    return codigo.slice(rama.body[0].start, rama.body[rama.body.length - 1].end);
  }
  if (!rama.body.length) return '';
  return codigo.slice(rama.body[0].start, rama.body[rama.body.length - 1].end);
}

/**
 * Resuelve UNA comparación: devuelve { inicio, fin, texto } con el reemplazo, o null si el contexto
 * no se puede simplificar con exactitud.
 */
function resolver(codigo, comparacion, padres) {
  let actual = comparacion.nodo;
  let valor = comparacion.valor;
  for (;;) {
    const padre = padres.get(actual);
    if (!padre) return null;
    if (padre.type === 'UnaryExpression' && padre.operator === '!') { valor = !valor; actual = padre; continue; }
    if (padre.type === 'LogicalExpression' && padre.operator !== '??') {
      const conjuncion = padre.operator === '&&';
      if (padre.left === actual) {
        const neutro = conjuncion ? valor : !valor;   // true && E → E ; false || E → E
        if (neutro) return { inicio: padre.start, fin: padre.end, texto: codigo.slice(padre.right.start, padre.right.end), envolver: !sitioSinPrecedencia(padre, padres) };
        actual = padre; continue;                      // false && E → false ; true || E → true
      }
      const neutro = conjuncion ? valor : !valor;     // E && true / E || false
      if (neutro && enContextoBooleano(padre, padres)) {
        return { inicio: padre.start, fin: padre.end, texto: codigo.slice(padre.left.start, padre.left.end), envolver: !sitioSinPrecedencia(padre, padres) };
      }
      return null;                                     // E && false: E se evalúa (efectos) — no se toca
    }
    if (padre.type === 'IfStatement' && padre.test === actual) {
      const rama = valor ? padre.consequent : padre.alternate;
      const texto = textoDeRama(codigo, rama, padre, padres.get(padre));
      if (texto === null) return null;
      // Si la rama que queda SALE siempre (return/throw/break/continue), lo que venía detrás en el
      // mismo bloque es código muerto —la rama opt-in que el knob ya no puede activar— y se quita con
      // ella. Si detrás hay una declaración que se eleva (function, var), no se toca: aborta.
      const contenedor = padres.get(padre);
      const hermanos = contenedor && (contenedor.type === 'BlockStatement' || contenedor.type === 'Program') ? contenedor.body
        : (contenedor && contenedor.type === 'SwitchCase' ? contenedor.consequent : null);
      if (rama && saleSiempre(rama) && hermanos) {
        const detras = hermanos.slice(hermanos.indexOf(padre) + 1);
        if (detras.length) {
          if (detras.some((sentencia) => sentencia.type === 'FunctionDeclaration' || (sentencia.type === 'VariableDeclaration' && sentencia.kind === 'var'))) return null;
          return { inicio: padre.start, fin: detras[detras.length - 1].end, texto, sentencia: true };
        }
      }
      // Un `else if` resuelto a vacío dejaría `else ;`: se borra el else entero desde el padre.
      const abuelo = padres.get(padre);
      if (!texto && abuelo && abuelo.type === 'IfStatement' && abuelo.alternate === padre) {
        return { inicio: abuelo.consequent.end, fin: padre.end, texto: '' };
      }
      return { inicio: padre.start, fin: padre.end, texto, sentencia: true };
    }
    if (padre.type === 'ConditionalExpression' && padre.test === actual) {
      const rama = valor ? padre.consequent : padre.alternate;
      return { inicio: padre.start, fin: padre.end, texto: codigo.slice(rama.start, rama.end), envolver: !sitioSinPrecedencia(padre, padres) };
    }
    return null;
  }
}

// Aplica el reemplazo. Una expresión que sustituye a otra va entre paréntesis si no es atómica (la
// precedencia del sitio puede ser más alta: `a && (b || c)`); una sentencia vacía borra su línea.
function envueltoEntero(texto) {
  if (!texto.startsWith('(') || !texto.endsWith(')')) return false;
  let profundidad = 0;
  for (let indice = 0; indice < texto.length; indice += 1) {
    const caracter = texto[indice];
    if (caracter === '"' || caracter === "'" || caracter === '`' || caracter === '/') return false;   // literales: no se analiza, se envuelve
    if (caracter === '(') profundidad += 1;
    else if (caracter === ')') { profundidad -= 1; if (profundidad === 0 && indice < texto.length - 1) return false; }
  }
  return profundidad === 0;
}

function aplicar(codigo, cambio) {
  let texto = cambio.texto;
  if (cambio.envolver) {
    const delante = codigo.slice(0, cambio.inicio).trimEnd();
    const detras = codigo.slice(cambio.fin).trimStart();
    const yaEntreParentesis = delante.endsWith('(') && detras.startsWith(')');
    // `(a) || (b)` empieza y acaba en paréntesis y NO está envuelto entero: pasaba por atómico y `(a || b) && c`
    // salía como `(a) || (b) && c` (2026-10-13, reggae/ska; en el navegador coincidía por suerte). Ahora solo
    // cuenta si el primer paréntesis es el que cierra al final; ante la duda se envuelve, que nunca hace daño.
    const atomico = /^[\w$.!]+(\([^()]*\))?$/.test(texto) || envueltoEntero(texto);
    if (!yaEntreParentesis && !atomico) texto = `(${texto})`;
  }
  if (cambio.sentencia && texto === '') {
    const inicioDeLinea = codigo.lastIndexOf('\n', cambio.inicio - 1) + 1;
    const finDeLinea = codigo.indexOf('\n', cambio.fin);
    const soloEso = codigo.slice(inicioDeLinea, cambio.inicio).trim() === '' && codigo.slice(cambio.fin, finDeLinea < 0 ? codigo.length : finDeLinea).trim() === '';
    if (soloEso) return codigo.slice(0, inicioDeLinea) + codigo.slice(finDeLinea < 0 ? codigo.length : finDeLinea + 1);
  }
  return codigo.slice(0, cambio.inicio) + texto + codigo.slice(cambio.fin);
}

// Inlinea un knob en un archivo (en memoria). null si alguna aparición no se deja.
function inlinearEnArchivo(codigo, nombre) {
  let actual = codigo;
  for (let vuelta = 0; vuelta < 200; vuelta += 1) {
    const arbol = parsear(actual);
    const comparaciones = comparacionesDe(arbol, nombre);
    if (!comparaciones.length) break;
    const padres = conPadres(arbol);
    // De la última a la primera: los reemplazos no mueven las posiciones de las anteriores.
    comparaciones.sort((a, b) => b.nodo.start - a.nodo.start);
    let cambio = resolver(actual, comparaciones[0], padres);
    // --literal (2026-10-17): donde no se puede simplificar (asignación, return, argumento, `E && k` con E de efectos),
    // la comparación se sustituye por su VALOR FIJO. Es exacto siempre —leer window.X no tiene efectos y un maduro vale
    // undefined—; deja `const x = false;` o `return true;`, más feo que un if resuelto pero sin knob.
    if (!cambio && LITERAL) cambio = { inicio: comparaciones[0].nodo.start, fin: comparaciones[0].nodo.end, texto: String(comparaciones[0].valor) };
    if (!cambio) return null;
    actual = aplicar(actual, cambio);
  }
  // Si sigue apareciendo `window.X` de otra forma, el knob no era solo un knob.
  if (new RegExp(`window\\.${nombre}\\b`).test(actual.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))) return null;
  parsear(actual);   // tiene que seguir siendo JS válido
  return actual;
}

// Los comentarios que anuncian el knob ("Knob: window.X = false (vuelve…)", "Flag: X.", "Opt-out:
// window.X") dejan de ser verdad. Solo se tocan LÍNEAS DE COMENTARIO (// o * al principio): se quita
// la cláusula del knob hasta el punto, el punto y coma o el final de línea; si la línea queda vacía,
// se borra. Lo que no encaja en esa forma queda listado para hacerlo a mano.
function limpiarComentarios(codigo, nombres) {
  const salida = [];
  for (const linea of codigo.split('\n')) {
    const recortada = linea.trimStart();
    const esComentario = recortada.startsWith('//') || recortada.startsWith('*');
    let nueva = linea;
    if (esComentario) {
      for (const nombre of nombres) {
        if (!nueva.includes(nombre)) continue;
        // Solo si la cláusula del knob llega hasta el final de la línea ("Knob: window.X = false
        // (vuelve a lo de antes)."): en mitad de una frase, o junto a otros knobs, se deja y se lista.
        const clausula = new RegExp(`\\s*\\(?(?:Knobs?|Flags?|Opt-out|Opt-in|Kill[- ]switch)\\s*:?\\s*(?:window\\.)?${nombre}\\b(?:\\s*=\\s*(?:true|false))?[^.]*\\.?\\)?\\s*$`, 'i');
        // …y la parte que se borra no nombra a OTRO knob (una línea "Knobs: A=false · B=false" se
        // llevaría por delante la documentación de B, que sigue vivo).
        nueva = nueva.replace(clausula, (borrado) => {
          const otros = (borrado.match(/\b[A-Z][A-Z0-9_]{4,}\b/g) || []).filter((otro) => otro !== nombre);
          return otros.length ? borrado : '';
        });
      }
      if (nueva !== linea) nueva = nueva.replace(/\s+$/, '');
    }
    if (esComentario && nueva !== linea && /^\s*(\/\/|\*)\s*$/.test(nueva)) continue;
    salida.push(nueva);
  }
  return salida.join('\n');
}

function main() {
  const maduros = censoDeMaduros();
  const fuera = textoDeFuera();
  // --proteger=archivo: un nombre por línea que no se toca aunque esté maduro (los A/B que la memoria o una guía de
  // escucha aún tiene pendientes: inlinearlos borraría la palanca con la que se va a oír).
  const rutaProtegidos = argumento('proteger', '');
  const protegidos = new Set(rutaProtegidos ? fs.readFileSync(rutaProtegidos, 'utf8').split(/\s+/).filter(Boolean) : []);
  const excluidos = [];
  const candidatos = [];
  const codigoDe = new Map();
  const leer = (archivo) => codigoDe.get(archivo) ?? codigoDe.set(archivo, fs.readFileSync(path.join(RAIZ, archivo), 'utf8')).get(archivo);
  const todoSrc = execFileSync('git', ['ls-files', 'src', 'app.js'], { cwd: RAIZ }).toString().split('\n').filter((a) => a.endsWith('.js'));

  for (const knob of maduros) {
    const nombre = knob.nombre;
    if (protegidos.has(nombre)) { excluidos.push([nombre, 'protegido por --proteger (A/B pendiente)']); continue; }
    if (new RegExp(`\\b${nombre}\\b`).test(fuera)) { excluidos.push([nombre, 'lo nombra scripts/, index.html, docs/usuario o web-deploy']); continue; }
    const asignado = todoSrc.some((archivo) => {
      const codigo = leer(archivo).replace(/\/\/.*$/gm, '');
      return new RegExp(`window\\.${nombre}\\s*=[^=]|['"]?\\b${nombre}['"]?\\s*:`).test(codigo) || new RegExp(`\\[\\s*['"]${nombre}['"]\\s*\\]`).test(codigo);
    });
    if (asignado) { excluidos.push([nombre, 'se asigna o se indexa en src/ (mando de runtime)']); continue; }
    candidatos.push(knob);
  }

  const nuevos = new Map();
  const inlineados = [];
  const abortados = [];
  for (const knob of candidatos) {
    if (inlineados.length >= MAXIMO) break;
    const archivos = knob.archivos.filter((archivo) => !ARCHIVOS_PEDIDOS.length || ARCHIVOS_PEDIDOS.includes(archivo));
    if (!archivos.length || archivos.length !== knob.archivos.length) continue;   // todo o nada: todos sus archivos en la tanda
    const propuesta = new Map();
    let ok = true;
    for (const archivo of archivos) {
      const codigo = nuevos.get(archivo) ?? leer(archivo);
      let resultado = null;
      try { resultado = inlinearEnArchivo(codigo, knob.nombre); } catch (e) { resultado = null; }
      if (resultado === null) { ok = false; break; }
      propuesta.set(archivo, resultado);
    }
    if (!ok) { abortados.push(knob.nombre); continue; }
    for (const [archivo, codigo] of propuesta) nuevos.set(archivo, codigo);
    inlineados.push(knob.nombre);
  }

  const rancios = [];
  for (const [archivo, codigoInlineado] of nuevos) {
    const codigo = limpiarComentarios(codigoInlineado, inlineados);
    parsear(codigo);
    if (APLICAR) fs.writeFileSync(path.join(RAIZ, archivo), codigo);
    codigo.split('\n').forEach((linea, indice) => {
      for (const nombre of inlineados) if (new RegExp(`\\b${nombre}\\b`).test(linea)) rancios.push(`${archivo}:${indice + 1}  ${nombre}`);
    });
  }

  console.log(`maduros ${maduros.length} · excluidos ${excluidos.length} · candidatos ${candidatos.length}`);
  console.log(`inlineados ${inlineados.length} en ${nuevos.size} archivos · abortados (contexto no simplificable) ${abortados.length}`);
  console.log(APLICAR ? '✓ escrito' : '(simulacro: --aplicar para escribir)');
  if (process.argv.includes('--detalle')) {
    console.log('\nINLINEADOS:\n  ' + inlineados.join('\n  '));
    console.log('\nABORTADOS:\n  ' + abortados.join('\n  '));
    console.log('\nEXCLUIDOS:\n  ' + excluidos.map(([nombre, motivo]) => `${nombre} — ${motivo}`).join('\n  '));
  }
  console.log(`\nComentarios que aún nombran un knob inlineado (${rancios.length}): arreglarlos a mano.`);
  rancios.slice(0, process.argv.includes('--detalle') ? Infinity : 15).forEach((linea) => console.log('  ' + linea));
}

main();

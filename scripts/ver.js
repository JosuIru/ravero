#!/usr/bin/env node
/**
 * VER — enseña UNA función, no el archivo de 5.788 líneas donde vive. (2026-09-21)
 * ================================================================================================
 * Tercera medición de la sesión del catálogo, y la que más pesa. Las dos primeras dieron
 * herramienta (`npm run que`, el andamiaje de sondas); la tercera —que las varas imprimen
 * demasiado— resultó FALSA: el censo son 19 líneas y `audita` 25, están bien dimensionadas.
 *
 * El coste de verdad es ABRIR CÓDIGO. `refresh-managed-clip-midi.js` tiene 5.788 líneas y 127
 * funciones: leerlo entero para mirar una de 45 es pagar cien veces lo que vale. Y en un repo sin
 * módulos, donde todo vive en `window.*` y app.js pisa a `src/`, saber DÓNDE está algo tampoco es
 * gratis.
 *
 *   npm run ver componerFraseDeLead          # la función entera, con su comentario
 *   npm run ver componerFraseDeLead --firma  # solo firma y cabecera: para saber qué hace
 *   npm run ver componerFraseDeLead --usos   # quién la llama, y desde dónde
 *
 * Si un nombre está definido en VARIOS sitios, las enseña todas y avisa: en este repo eso no es
 * una curiosidad, es el bug clásico — app.js carga el último y su versión GANA, así que editar la
 * de `src/` no hace nada (ver CLAUDE.md, "regla de oro"). Aquí se ve de un vistazo.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const RAIZ_DEL_PROYECTO = path.resolve(__dirname, '..');
const LIMITE_DE_LINEAS = 400; // una función más larga que esto ya es un problema en sí misma

/** Los sitios donde este repo define algo con nombre. Son varios porque no hay módulos. */
function patronesDeDefinicion(simbolo) {
  const escapado = simbolo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [
    new RegExp(`^\\s*(?:async\\s+)?function\\s+${escapado}\\s*\\(`),          // function X(
    new RegExp(`^\\s*(?:const|let|var)\\s+${escapado}\\s*=\\s*(?:async\\s*)?(?:function|\\()`), // const X = (
    new RegExp(`^\\s*window\\.${escapado}\\s*=`),                             // window.X =
    new RegExp(`^\\s*${escapado}\\s*[:(]\\s*(?:async\\s*)?(?:function|\\()`),  // X: function  /  X(  en objeto
    new RegExp(`^\\s*(?:const|let|var)\\s+${escapado}\\s*=`),                 // const X = (tabla, constante)
  ];
}

function archivosDeCodigo() {
  const salida = execSync('git ls-files "src/**/*.js" app.js', { cwd: RAIZ_DEL_PROYECTO }).toString();
  return salida.trim().split('\n').filter(Boolean);
}

/** Desde la línea de la definición, devuelve hasta donde se cierran las llaves que abre. */
function cuerpoDesde(lineas, indiceDeInicio) {
  let profundidad = 0;
  let haAbierto = false;
  const recogidas = [];
  for (let indice = indiceDeInicio; indice < lineas.length && recogidas.length < LIMITE_DE_LINEAS; indice += 1) {
    const linea = lineas[indice];
    recogidas.push(linea);
    // Contar llaves ignorando las de cadenas y comentarios sería más exacto, pero para mirar una
    // función basta: si se descuadra, el límite de líneas corta y el aviso lo dice.
    const sinCadenas = linea.replace(/'[^']*'|"[^"]*"|`[^`]*`|\/\/.*$/g, '');
    for (const caracter of sinCadenas) {
      if (caracter === '{') { profundidad += 1; haAbierto = true; }
      if (caracter === '}') profundidad -= 1;
    }
    if (haAbierto && profundidad <= 0) return { lineas: recogidas, completa: true };
  }
  return { lineas: recogidas, completa: false };
}

/** El comentario inmediatamente anterior, que en este repo es donde está el PORQUÉ. */
function cabeceraDe(lineas, indiceDeInicio) {
  const recogidas = [];
  for (let indice = indiceDeInicio - 1; indice >= 0 && recogidas.length < 30; indice -= 1) {
    const texto = lineas[indice].trim();
    if (texto === '') { if (recogidas.length) break; else continue; }
    if (texto.startsWith('*') || texto.startsWith('/*') || texto.startsWith('//') || texto.startsWith('*/')) {
      recogidas.unshift(lineas[indice]);
      if (texto.startsWith('/*')) break;
      continue;
    }
    break;
  }
  return recogidas;
}

function buscarDefiniciones(simbolo) {
  const patrones = patronesDeDefinicion(simbolo);
  const encontradas = [];
  for (const rutaRelativa of archivosDeCodigo()) {
    const contenido = fs.readFileSync(path.join(RAIZ_DEL_PROYECTO, rutaRelativa), 'utf8');
    if (!contenido.includes(simbolo)) continue;
    const lineas = contenido.split('\n');
    for (let indice = 0; indice < lineas.length; indice += 1) {
      const patronQueCoincide = patrones.findIndex((patron) => patron.test(lineas[indice]));
      if (patronQueCoincide === -1) continue;
      // `window.X = X;` es publicar lo que ya está definido arriba, no definirlo otra vez. Sin
      // esta excepción, cada re-export se contaba como colisión y el aviso perdía todo su valor.
      if (new RegExp(`^\\s*window\\.${simbolo}\\s*=\\s*${simbolo}\\s*;?\\s*$`).test(lineas[indice])) continue;
      encontradas.push({
        archivo: rutaRelativa,
        linea: indice + 1,
        indice,
        lineas,
        // Cuanto más arriba el patrón, más segura es la definición: `function X(` manda sobre
        // `const X =`, que puede ser cualquier cosa.
        certeza: patrones.length - patronQueCoincide,
      });
    }
  }
  return encontradas.sort((a, b) => b.certeza - a.certeza);
}

function mostrarUsos(simbolo) {
  let salida = '';
  try {
    salida = execSync(
      `grep -rn --include='*.js' -F '${simbolo}' src app.js | grep -v '^\\s*\\*' | head -40`,
      { cwd: RAIZ_DEL_PROYECTO, shell: '/bin/bash' }).toString();
  } catch { salida = ''; }
  const lineas = salida.trim().split('\n').filter(Boolean);
  console.log(`\n── quién nombra a ${simbolo} (${lineas.length}${lineas.length === 40 ? '+' : ''})`);
  for (const linea of lineas) {
    const [archivo, numero, ...resto] = linea.split(':');
    console.log(`  ${archivo}:${numero}  ${resto.join(':').trim().slice(0, 110)}`);
  }
}

function principal() {
  const argumentos = process.argv.slice(2);
  const soloFirma = argumentos.includes('--firma');
  const conUsos = argumentos.includes('--usos');
  const simbolo = argumentos.find((argumento) => !argumento.startsWith('--'));

  if (!simbolo) {
    console.log('Uso: npm run ver <nombre> [--firma] [--usos]');
    process.exit(1);
  }

  const definiciones = buscarDefiniciones(simbolo);
  if (!definiciones.length) {
    console.log(`\nNo encuentro dónde se define "${simbolo}".`);
    console.log('Si es un global que llega de otro sitio, prueba: npm run ver ' + simbolo + ' --usos\n');
    if (conUsos) mostrarUsos(simbolo);
    return;
  }

  if (definiciones.length > 1) {
    console.log(`\n⚠ ${simbolo} está definido en ${definiciones.length} sitios.`);
    console.log('  En este repo eso no es una curiosidad: app.js es el ÚLTIMO script, así que su');
    console.log('  versión GANA y editar la de src/ no hace nada (CLAUDE.md, "regla de oro").');
    for (const definicion of definiciones) console.log(`   · ${definicion.archivo}:${definicion.linea}`);
  }

  const principal_ = definiciones[0];
  const cabecera = cabeceraDe(principal_.lineas, principal_.indice);
  console.log(`\n── ${principal_.archivo}:${principal_.linea}`);
  for (const linea of cabecera) console.log(linea);

  if (soloFirma) {
    console.log(principal_.lineas[principal_.indice]);
  } else {
    const cuerpo = cuerpoDesde(principal_.lineas, principal_.indice);
    for (const linea of cuerpo.lineas) console.log(linea);
    if (!cuerpo.completa) {
      console.log(`\n⚠ cortado a ${LIMITE_DE_LINEAS} líneas: o es una función monstruo, o las llaves`);
      console.log('  se descuadraron al contarlas. Ábrela con sed si necesitas el resto.');
    }
  }

  if (conUsos) mostrarUsos(simbolo);
  console.log('');
}

// Como módulo, `palanca` reutiliza sus piezas sin ejecutar la búsqueda.
if (require.main === module) principal();
module.exports = { cabeceraDe, archivosDeCodigo, RAIZ_DEL_PROYECTO };

#!/usr/bin/env node
/**
 * ANOTAR CATCH MUDOS — que el error tragado deje rastro sin encender la franja (2026-10-17, PLAN-DIEZ §2 codigo.catch-mudos)
 * ================================================================================================
 * Quedaban 551 `catch` vacíos. Convertirlos a `RedDeFallos.avisar` no vale a ciegas: avisar enciende la franja roja
 * «FALLO EN EL MOTOR» para el usuario, y muchos catch envuelven cosas que FALLAN A PROPÓSITO (detección de funciones,
 * un nodo que ya estaba parado). `RedDeFallos.anotar` registra sin franja ni consola: queda en informe() y en fallos().
 *
 * BENIGNOS (se dejan mudos, son los ~400 que la franja del boletín ya descuenta): el try solo hace llamadas a
 * disconnect/stop/close/cancel…/removeEventListener/revokeObjectURL, o toca localStorage/sessionStorage.
 * El resto recibe `window.RedDeFallos?.anotar(e, '<archivo> · <función>')` (con parámetro si el catch no lo tenía).
 * Fuera: los archivos que corren sin window (worklets con registerProcessor, workers).
 *
 * Uso:  node scripts/refactor/anotar-catch-mudos.js            # simulacro: cuántos y dónde
 *       node scripts/refactor/anotar-catch-mudos.js --aplicar
 */
'use strict';
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

const RAIZ = path.resolve(__dirname, '..', '..');
const APLICAR = process.argv.includes('--aplicar');
const METODOS_BENIGNOS = /^(disconnect|stop|close|cancelScheduledValues|cancelAndHoldAtTime|removeEventListener|revokeObjectURL|abort|suspend|releasePointerCapture|removeChild|remove|pause|clearInterval|clearTimeout|cancelAnimationFrame|unobserve|disconnectObserver)$/;

function archivos() {
  const lista = ['app.js'];
  const recorrer = (dir) => { for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) { const r = path.posix.join(dir, e.name); if (e.isDirectory()) recorrer(r); else if (e.name.endsWith('.js')) lista.push(r); } };
  recorrer('src');
  return lista;
}

function esBenigno(codigo, bloque) {
  const texto = codigo.slice(bloque.start, bloque.end);
  if (/\b(localStorage|sessionStorage)\b/.test(texto)) return true;
  if (!bloque.body.length) return true;
  return bloque.body.every((sentencia) => {
    const expresion = sentencia.type === 'ExpressionStatement' ? sentencia.expression : null;
    const llamada = expresion && (expresion.type === 'ChainExpression' ? expresion.expression : expresion);
    if (!llamada || llamada.type !== 'CallExpression') return false;
    const callee = llamada.callee.type === 'ChainExpression' ? llamada.callee.expression : llamada.callee;
    return callee.type === 'MemberExpression' && !callee.computed && METODOS_BENIGNOS.test(callee.property.name);
  });
}

// Recorre el árbol con la pila de ancestros (sin acorn-walk, que no es dependencia del repo).
function recorrer(nodo, ancestros, visitar) {
  if (!nodo || typeof nodo.type !== 'string') return;
  visitar(nodo, ancestros);
  ancestros.push(nodo);
  for (const clave of Object.keys(nodo)) {
    if (clave === 'loc' || clave === 'start' || clave === 'end') continue;
    const valor = nodo[clave];
    if (Array.isArray(valor)) for (const hijo of valor) recorrer(hijo, ancestros, visitar);
    else if (valor && typeof valor.type === 'string') recorrer(valor, ancestros, visitar);
  }
  ancestros.pop();
}

function nombreDeFuncion(ancestros) {
  for (let i = ancestros.length - 1; i >= 0; i -= 1) {
    const nodo = ancestros[i];
    if ((nodo.type === 'FunctionDeclaration' || nodo.type === 'FunctionExpression') && nodo.id) return nodo.id.name;
    if (nodo.type === 'VariableDeclarator' && nodo.id && nodo.id.type === 'Identifier' && /Function/.test(nodo.init && nodo.init.type)) return nodo.id.name;
    if (nodo.type === 'Property' && nodo.key && (nodo.key.name || nodo.key.value) && /Function/.test(nodo.value && nodo.value.type)) return nodo.key.name || nodo.key.value;
    if (nodo.type === 'MethodDefinition' && nodo.key) return nodo.key.name;
    if (nodo.type === 'AssignmentExpression' && /Function/.test(nodo.right && nodo.right.type)) {
      const izquierda = nodo.left; if (izquierda.type === 'MemberExpression' && !izquierda.computed) return izquierda.property.name;
      if (izquierda.type === 'Identifier') return izquierda.name;
    }
  }
  return 'arranque';
}

let total = 0; let benignos = 0; let anotados = 0; const porArchivo = {};
for (const archivo of archivos()) {
  const codigo = fs.readFileSync(path.join(RAIZ, archivo), 'utf8');
  if (/registerProcessor\s*\(|\bself\.onmessage\b|importScripts\s*\(/.test(codigo)) continue;
  if (archivo === 'src/core/red-de-fallos.js') continue;   // la red no se anota a sí misma
  let arbol;
  try { arbol = acorn.parse(codigo, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true }); } catch (e) { console.error('no parsea', archivo, e.message); continue; }
  const cambios = [];
  recorrer(arbol, [], (nodo, ancestros) => {
    if (nodo.type !== 'TryStatement') return;
    {
      const manejador = nodo.handler;
      if (!manejador || manejador.body.body.length) return;
      total += 1;
      if (esBenigno(codigo, nodo.block)) { benignos += 1; return; }
      const parametro = manejador.param && manejador.param.type === 'Identifier' ? manejador.param.name : null;
      const contexto = `${path.posix.basename(archivo)} · ${nombreDeFuncion(ancestros)}`.replace(/'/g, '');
      const llamada = `window.RedDeFallos?.anotar(${parametro || 'error'}, '${contexto}');`;
      cambios.push({ manejador, parametro, llamada });
    }
  });
  if (!cambios.length) continue;
  porArchivo[archivo] = cambios.length; anotados += cambios.length;
  if (!APLICAR) continue;
  let salida = codigo;
  for (const { manejador, parametro, llamada } of cambios.sort((a, b) => b.manejador.start - a.manejador.start)) {
    const cuerpo = manejador.body;
    const dentro = salida.slice(cuerpo.start + 1, cuerpo.end - 1);
    // El comentario que explicaba por qué se tragaba se conserva delante de la anotación.
    const comentario = dentro.trim();
    const inicioDeLinea = salida.lastIndexOf('\n', manejador.start) + 1;
    const sangria = (salida.slice(inicioDeLinea).match(/^[ \t]*/) || [''])[0];
    // Un comentario de línea dentro del cuerpo se comería la llave de cierre: entonces la llave va en su línea.
    const nuevoCuerpo = !comentario ? `{ ${llamada} }`
      : (/\/\//.test(comentario) || comentario.includes('\n') ? `{\n${sangria}  ${llamada}\n${sangria}  ${comentario}\n${sangria}}` : `{ ${llamada} ${comentario} }`);
    const cabecera = parametro ? salida.slice(manejador.start, cuerpo.start) : (manejador.param ? null : 'catch (error) ');
    if (cabecera === null) continue;   // desestructurado: se deja
    salida = salida.slice(0, manejador.start) + cabecera + nuevoCuerpo + salida.slice(cuerpo.end);
  }
  acorn.parse(salida, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true });
  fs.writeFileSync(path.join(RAIZ, archivo), salida);
}
console.log(`catch mudos ${total} · benignos (se quedan) ${benignos} · a anotar ${anotados}`);
for (const [archivo, n] of Object.entries(porArchivo).sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  ${n}\t${archivo}`);
if (!APLICAR) console.log('(simulacro: --aplicar para escribir)');

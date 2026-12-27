#!/usr/bin/env node
/**
 * GUARDIÁN DE CATCH MUDOS — que un error deje de desaparecer sin rastro
 * ============================================================================
 * Medido el 2026-09-04: de los 1.317 `catch` del motor, 787 están VACÍOS. Capturan la
 * excepción y no dicen nada: ni consola, ni marca, ni nada. Con eso, el fallo típico de
 * aquí es "una capa deja de sonar y no hay una sola línea en ningún sitio" — y como todo
 * se valida A OÍDO, el síntoma llega días después convertido en "suena raro".
 *
 * Este guardián NO exige limpiar los 787 de golpe: los congela. Un catch mudo NUEVO es un
 * error que alguien decidió perder hoy, y eso sí se para en el pre-commit. Los viejos se
 * van convirtiendo por zonas, empezando por la cadena de audio.
 *
 * Qué cuenta como mudo: el cuerpo del catch, quitados los comentarios, está vacío. Un
 * `catch (e) { /* noop *\/ }` es mudo aunque el comentario explique por qué — el comentario
 * no se ve cuando el usuario dice "no suena".
 *
 * Cómo dejar de ser mudo (cualquiera de las tres vale):
 *     catch (e) { window.RedDeFallos?.avisar(e, 'cargar el banco de batería'); }
 *     catch (e) { console.warn('[bajo] sin escala viva, se cae al cromatismo', e); }
 *     catch (e) { estado.ultimoFallo = e; }        // si algo lo va a leer después
 *
 * El baseline es un CONTEO POR ARCHIVO, no por línea: así refactorizar y mover código no
 * genera ruido, y bajar la cuenta se premia con --update (ratchet hacia abajo).
 *
 * Uso:  node scripts/audit/check-catch-mudos.js [--update] [--lista] [--peores]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'catch-mudos-baseline.json');

function listarArchivos() {
  const encontrados = ['app.js'];
  const recorrer = (dir) => {
    for (const entrada of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      const relativo = path.posix.join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(relativo);
      else if (entrada.name.endsWith('.js')) encontrados.push(relativo);
    }
  };
  recorrer('src');
  return encontrados.sort();
}

/** Quita comentarios y cadenas para poder mirar si el cuerpo hace ALGO. */
function sinComentariosNiCadenas(texto) {
  let salida = '';
  let modo = null;   // 'linea' | 'bloque' | comilla
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const siguiente = texto[i + 1];
    if (modo === 'linea') { if (c === '\n') { modo = null; salida += c; } continue; }
    if (modo === 'bloque') { if (c === '*' && siguiente === '/') { modo = null; i++; } continue; }
    if (modo) {   // dentro de una cadena
      if (c === '\\') { i++; continue; }
      if (c === modo) modo = null;
      continue;
    }
    if (c === '/' && siguiente === '/') { modo = 'linea'; continue; }
    if (c === '/' && siguiente === '*') { modo = 'bloque'; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { modo = c; continue; }
    salida += c;
  }
  return salida;
}

/**
 * Sustituye comentarios por espacios, conservando saltos de línea y longitud: así el texto
 * sigue teniendo las mismas posiciones y los números de línea no bailan.
 */
function neutralizarComentarios(texto) {
  let salida = '';
  let modo = null;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const siguiente = texto[i + 1];
    if (modo === 'linea') { if (c === '\n') { modo = null; salida += c; } else salida += ' '; continue; }
    if (modo === 'bloque') { if (c === '*' && siguiente === '/') { modo = null; salida += '  '; i++; } else salida += (c === '\n' ? c : ' '); continue; }
    if (modo) {   // dentro de una cadena: se conserva, el cuerpo del catch se juzga aparte
      salida += c;
      if (c === '\\') { salida += (siguiente === undefined ? '' : siguiente); i++; continue; }
      if (c === modo) modo = null;
      continue;
    }
    if (c === '/' && siguiente === '/') { modo = 'linea'; salida += ' '; continue; }
    if (c === '/' && siguiente === '*') { modo = 'bloque'; salida += ' '; continue; }
    if (c === '"' || c === "'" || c === '`') { modo = c; salida += c; continue; }
    salida += c;
  }
  return salida;
}

/** Los catch de un archivo, con su línea y si son mudos. */
function catchesDe(rutaRelativa) {
  const crudo = fs.readFileSync(path.join(RAIZ, rutaRelativa), 'utf8');
  // Los `catch` CITADOS EN UN COMENTARIO no existen (2026-09-04). Este guardián acusó a
  // red-de-fallos.js de meter un catch mudo por una frase que decía «antes eran
  // `catch (e) {}` y costaban cero». Es el mismo fallo que ya se corrigió en el censo de
  // knobs: contar dentro de comentarios. Se neutraliza el texto conservando las posiciones
  // (sinComentariosNiCadenas sustituye por vacío, así que aquí se rellena a espacios) para
  // que los números de línea del informe sigan siendo los del archivo real.
  const texto = neutralizarComentarios(crudo);
  const patron = /\bcatch\s*(\([^)]*\))?\s*\{/g;
  const resultado = [];
  let m;
  while ((m = patron.exec(texto)) !== null) {
    // Recorrer hasta la llave de cierre del bloque, contando anidamiento.
    let profundidad = 1;
    let i = m.index + m[0].length;
    const inicio = i;
    while (i < texto.length && profundidad > 0) {
      const c = texto[i];
      if (c === '{') profundidad++;
      else if (c === '}') profundidad--;
      else if (c === '"' || c === "'" || c === '`') {   // saltar cadenas enteras
        const comilla = c;
        i++;
        while (i < texto.length && texto[i] !== comilla) { if (texto[i] === '\\') i++; i++; }
      } else if (c === '/' && texto[i + 1] === '/') { while (i < texto.length && texto[i] !== '\n') i++; }
      else if (c === '/' && texto[i + 1] === '*') { i += 2; while (i < texto.length && !(texto[i] === '*' && texto[i + 1] === '/')) i++; i++; }
      i++;
    }
    const cuerpo = texto.slice(inicio, i - 1);
    const mudo = sinComentariosNiCadenas(cuerpo).trim() === '';
    resultado.push({ linea: texto.slice(0, m.index).split('\n').length, mudo });
  }
  return resultado;
}

function censar() {
  const porArchivo = {};
  let totalCatch = 0;
  let totalMudos = 0;
  const detalle = [];
  for (const rutaRelativa of listarArchivos()) {
    const catches = catchesDe(rutaRelativa);
    if (!catches.length) continue;
    const mudos = catches.filter((c) => c.mudo);
    totalCatch += catches.length;
    totalMudos += mudos.length;
    if (mudos.length) {
      porArchivo[rutaRelativa] = mudos.length;
      detalle.push({ archivo: rutaRelativa, mudos: mudos.length, lineas: mudos.map((c) => c.linea) });
    }
  }
  return { porArchivo, totalCatch, totalMudos, detalle };
}

function main() {
  const argumentos = process.argv.slice(2);
  const censo = censar();

  if (argumentos.includes('--update')) {
    fs.writeFileSync(BASELINE, JSON.stringify(censo.porArchivo, null, 2) + '\n');
    console.log(`Baseline de catch mudos actualizado: ${censo.totalMudos} en ${Object.keys(censo.porArchivo).length} archivos.`);
    return;
  }

  if (argumentos.includes('--peores')) {
    console.log('\n  CATCH MUDOS — los archivos con más errores que se pierden\n');
    for (const fila of censo.detalle.sort((a, b) => b.mudos - a.mudos).slice(0, 20)) {
      console.log('  ' + String(fila.mudos).padStart(4) + '  ' + fila.archivo);
    }
    console.log('');
    return;
  }
  if (argumentos.includes('--lista')) {
    for (const fila of censo.detalle) console.log(fila.archivo + ': ' + fila.lineas.join(', '));
    return;
  }

  if (!fs.existsSync(BASELINE)) {
    console.error('✗ No hay baseline. Créalo con --update tras revisar el censo (--peores).');
    process.exit(1);
  }
  const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));

  const nuevos = [];
  const mejorados = [];
  for (const [archivo, cuenta] of Object.entries(censo.porArchivo)) {
    const previo = baseline[archivo] || 0;
    if (cuenta > previo) nuevos.push({ archivo, previo, cuenta });
  }
  for (const [archivo, previo] of Object.entries(baseline)) {
    const cuenta = censo.porArchivo[archivo] || 0;
    if (cuenta < previo) mejorados.push({ archivo, previo, cuenta });
  }

  if (nuevos.length) {
    console.error('\n✗ GUARDIÁN DE CATCH MUDOS: errores nuevos que se pierden en silencio.\n');
    for (const n of nuevos) console.error(`    ${n.archivo}: ${n.previo} → ${n.cuenta}`);
    console.error('\n  Un catch vacío es un error que alguien decide perder. Deja rastro:');
    console.error("    catch (e) { window.RedDeFallos?.avisar(e, 'qué se estaba haciendo'); }");
    console.error('\n  Si de verdad hay que tragárselo, dilo en el commit y: --update\n');
    process.exit(1);
  }

  const totalBaseline = Object.values(baseline).reduce((a, b) => a + b, 0);
  const porcentaje = censo.totalCatch ? Math.round((censo.totalMudos / censo.totalCatch) * 100) : 0;
  if (mejorados.length) {
    console.log(`\n✓ Sin catch mudos nuevos — y BAJAN en ${mejorados.length} archivo(s):`);
    for (const m of mejorados.slice(0, 8)) console.log(`    ${m.archivo}: ${m.previo} → ${m.cuenta}`);
    console.log(`  Congela la mejora: node scripts/audit/check-catch-mudos.js --update\n`);
  } else {
    console.log(`✓ Sin catch mudos nuevos (${censo.totalMudos} de ${censo.totalCatch} catch = ${porcentaje}%, baseline ${totalBaseline}).`);
  }
}

main();

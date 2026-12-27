#!/usr/bin/env node
/**
 * IMPLEMENTACIONES MUDAS — lo que está escrito y nadie llama
 * ============================================================================
 * La pregunta del usuario, 2026-09-04: "¿hay arreglos e implementaciones que no se están
 * usando o están siendo silenciados?". Ese día aparecieron SEIS casos en una tarde:
 *
 *   · production-fx llevaba SEMANAS sin sonar — un ReferenceError por compás que se
 *     tragaba un catch vacío. Ninguna de las ~250 herramientas lo dijo.
 *   · Chorus/Flanger/Phaser: 511 líneas, `new Chorus(` no existía en ningún sitio.
 *   · AudioContextManager.onContextCreated: sin un solo suscriptor externo, porque el
 *     creador real asignaba window.audioCtx a mano sin avisar.
 *   · El lag del scheduler: calculado en cada ciclo, muriendo en una variable local.
 *   · masterStereoWidener: declarado en app.js y nunca asignado.
 *   · garageband escribe alchemyState.effects y NADIE lo lee.
 *
 * Todos comparten forma: código correcto, bien escrito, que no llega a ejecutarse. En un
 * motor que se valida A OÍDO eso es invisible — no falla, simplemente no suena.
 *
 * CÓMO SE BUSCA UN CONSUMIDOR, y aquí está el truco que costó un falso positivo de 1.655
 * líneas: en este proyecto los globales se leen de TRES formas, y mirar solo la primera
 * hace que código VIVO parezca muerto.
 *     window.MasteringChain          ← la obvia
 *     new MasteringChain(ctx)        ← global suelto, sin `window.`
 *     typeof MasteringChain !== ...  ← la comprobación defensiva de rigor aquí
 * Además se ignoran comentarios: un nombre citado en una nota no lo usa nadie.
 *
 * Uso:  node scripts/audit/check-implementaciones-mudas.js [--update] [--todos]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const BASELINE = path.join(__dirname, 'implementaciones-mudas-baseline.json');

// Nombres que NO son implementación muda aunque nadie los llame desde el código:
// herramientas de consola y sondas de diagnóstico, que existen para escribirlas a mano.
const ES_DIAGNOSTICO = /^(__|debug|diagnose|dump|print|show|test|probe|audit)/i;
const ES_DIAG_SUFIJO = /(Stats|Diag|Info|Census|Report)$/;

function codigoDeLaLinea(linea) {
  const texto = String(linea);
  const sangrado = texto.trimStart();
  if (sangrado.startsWith('*') || sangrado.startsWith('/*')) return '';
  let comilla = null;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comilla) {
      if (c === '\\') i++;
      else if (c === comilla) comilla = null;
    } else if (c === '"' || c === "'" || c === '`') comilla = c;
    else if (c === '/' && texto[i + 1] === '/') return texto.slice(0, i);
  }
  return texto;
}

function listarArchivos() {
  const encontrados = [];
  const recorrer = (dir) => {
    for (const entrada of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      const relativo = path.posix.join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(relativo);
      else if (entrada.name.endsWith('.js')) encontrados.push(relativo);
    }
  };
  recorrer('src');
  encontrados.push('app.js');
  return encontrados.sort();
}

function main() {
  const archivos = listarArchivos();
  const codigoDe = new Map();
  for (const ruta of archivos) {
    codigoDe.set(ruta, fs.readFileSync(path.join(RAIZ, ruta), 'utf8').split('\n').map(codigoDeLaLinea).join('\n'));
  }
  // index.html también consume: sus scripts inline llaman a cosas del motor.
  const indexHtml = fs.existsSync(path.join(RAIZ, 'index.html'))
    ? fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8') : '';

  const mudas = [];
  for (const ruta of archivos) {
    const propio = codigoDe.get(ruta);
    const exportados = [...new Set([...propio.matchAll(/window\.([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=)/g)].map((m) => m[1]))];
    for (const nombre of exportados) {
      if (/^[A-Z0-9_]+$/.test(nombre)) continue;                 // knobs y tablas: los mira otro guardián
      if (ES_DIAGNOSTICO.test(nombre) || ES_DIAG_SUFIJO.test(nombre)) continue;
      const patron = new RegExp('\\b' + nombre + '\\b', 'g');
      let consumidores = 0;
      for (const [otro, texto] of codigoDe) {
        if (otro === ruta) {
          // OJO: el archivo propio TAMBIÉN cuenta, y esto no es un detalle. Media UI del
          // Estudio se engancha con `<button onclick="deleteLoop(...)">` dentro de un
          // template literal DEL MISMO módulo. Excluir el archivo que define marcaba como
          // muertas ~200 funciones perfectamente vivas. Lo que se descuenta no es el
          // archivo: son las dos líneas que NO son uso — la declaración y el export.
          const usos = (texto.match(patron) || []).length;
          const declara = (texto.match(new RegExp('(function|const|let|var)\\s+' + nombre + '\\b', 'g')) || []).length;
          const exporta = (texto.match(new RegExp('window\\.' + nombre + '\\s*=', 'g')) || []).length;
          if (usos - declara - exporta > 0) { consumidores++; break; }
          continue;
        }
        if (patron.test(texto)) { consumidores++; break; }
        patron.lastIndex = 0;
      }
      if (!consumidores && patron.test(indexHtml)) consumidores++;
      if (!consumidores) mudas.push(ruta + '::' + nombre);
    }
  }
  mudas.sort();

  if (process.argv.includes('--update')) {
    fs.writeFileSync(BASELINE, JSON.stringify(mudas, null, 2) + '\n');
    console.log(`Baseline de implementaciones mudas actualizado: ${mudas.length}.`);
    return;
  }
  if (process.argv.includes('--todos')) {
    const porArchivo = new Map();
    for (const m of mudas) {
      const [archivo, nombre] = m.split('::');
      if (!porArchivo.has(archivo)) porArchivo.set(archivo, []);
      porArchivo.get(archivo).push(nombre);
    }
    console.log('\n  IMPLEMENTACIONES MUDAS (escritas y sin un solo consumidor)\n');
    for (const [archivo, nombres] of [...porArchivo].sort((a, b) => b[1].length - a[1].length)) {
      console.log(`  ${String(nombres.length).padStart(3)}  ${archivo}`);
      console.log(`       ${nombres.join(', ')}`);
    }
    console.log(`\n  ${mudas.length} en ${porArchivo.size} archivos.\n`);
    return;
  }

  if (!fs.existsSync(BASELINE)) {
    console.error('✗ No hay baseline. Revisa el censo (--todos) y créalo con --update.');
    process.exit(1);
  }
  const baseline = new Set(JSON.parse(fs.readFileSync(BASELINE, 'utf8')));
  const nuevas = mudas.filter((m) => !baseline.has(m));
  const resueltas = [...baseline].filter((m) => !mudas.includes(m));

  if (nuevas.length) {
    console.error('\n✗ IMPLEMENTACIONES MUDAS NUEVAS: escritas y sin nadie que las llame.\n');
    for (const n of nuevas) console.error('    ' + n);
    console.error('\n  Si algo debe sonar, hay que ENCHUFARLO a su consumidor; si es una herramienta');
    console.error('  de consola, nómbrala con prefijo debug/__ y este guardián la dejará pasar.');
    console.error('  Si de verdad se queda escrita sin usar, dilo en el commit y: --update\n');
    process.exit(1);
  }
  if (resueltas.length) {
    console.log(`\n✓ Sin implementaciones mudas nuevas — y ${resueltas.length} han encontrado consumidor:`);
    for (const r of resueltas.slice(0, 6)) console.log('    ' + r);
    console.log('  Congela la mejora: node scripts/audit/check-implementaciones-mudas.js --update\n');
    return;
  }
  console.log(`✓ Sin implementaciones mudas nuevas (${mudas.length} conocidas en baseline).`);
}

main();

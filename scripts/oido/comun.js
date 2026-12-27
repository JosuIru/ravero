/**
 * OÍDO · COMÚN — el turno compartido entre sesiones y el registro de lo medido.
 * ============================================================================
 * (2026-09-16, "¿algo más para optimizar mediciones?"). Dos pérdidas de tiempo de ese día que
 * no eran de ninguna herramienta concreta, sino de que las herramientas no se conocían entre sí:
 *
 * 1. TURNO. Dos sesiones renderizando a la vez en la misma máquina: una esperó casi una hora a
 *    ciegas y otra lanzó su tanda ENCIMA de los renders ajenos (tres Chrome contra tres Chrome,
 *    medidas contaminadas). `esperarTurno` hace que se turnen y que quien espera sepa a quién y
 *    desde cuándo. Los procesos del MISMO grupo (una tanda y sus renders hijos, un script de bash
 *    y sus renders en paralelo) comparten turno: se identifican por el GRUPO DE PROCESOS de Linux,
 *    así que el paralelismo dentro de una tanda no se pierde.
 *
 * 2. REGISTRO. "¿Esto ya lo medí?" y "¿qué daba antes de este cambio?" se contestaban repitiendo
 *    la medida. `registrar` anota cada medición con la HUELLA DEL CÓDIGO que sonó (contenido de
 *    src/, app.js e index.html, con o sin commit) y sus argumentos; `buscarEnRegistro` encuentra
 *    la misma pregunta hecha sobre el mismo código. Ver `npm run oido:registro`.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { createHash } = require('crypto');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIRECTORIO_TURNO = path.join(RAIZ, 'reportes', 'oido', '.turno');
const REGISTRO = path.join(RAIZ, 'reportes', 'oido', 'registro.jsonl');

const dormir = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));

function grupoDeProcesos(pid) {
  try {
    const estado = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    // El campo 2 (nombre) puede llevar espacios y va entre paréntesis: se cuenta desde el cierre.
    return Number(estado.slice(estado.lastIndexOf(')') + 2).split(' ')[2]);
  } catch (error) { return null; }
}
function sigueVivo(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
}

function titularesAjenos(miGrupo) {
  let entradas = [];
  try { entradas = fs.readdirSync(DIRECTORIO_TURNO); } catch (error) { return []; }
  const ajenos = [];
  for (const nombre of entradas) {
    const ruta = path.join(DIRECTORIO_TURNO, nombre);
    let titular;
    try { titular = JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (error) { continue; }
    if (!titular || !sigueVivo(titular.pid)) { try { fs.unlinkSync(ruta); } catch (error) { /* ya no está */ } continue; }
    if (titular.grupo !== miGrupo) ajenos.push(titular);
  }
  return ajenos.sort((primero, segundo) => primero.desde - segundo.desde);
}

/**
 * Espera a que ninguna otra sesión esté midiendo y reserva el turno hasta que el proceso acabe.
 * `que` es una frase corta para quien espera ("tanda techno × 3 ramas"). Knob: OIDO_SIN_TURNO=1.
 */
async function esperarTurno(que) {
  if (process.env.OIDO_SIN_TURNO === '1') return;
  fs.mkdirSync(DIRECTORIO_TURNO, { recursive: true });
  const miGrupo = grupoDeProcesos(process.pid) ?? process.pid;
  const miEntrada = path.join(DIRECTORIO_TURNO, `${process.pid}.json`);
  const liberar = () => { try { fs.unlinkSync(miEntrada); } catch (error) { /* ya liberado */ } };
  process.on('exit', liberar);
  for (const senal of ['SIGINT', 'SIGTERM']) process.on(senal, () => { liberar(); process.exit(130); });
  const inicioDeEspera = Date.now();
  let ultimoAviso = 0;
  for (;;) {
    const ajenos = titularesAjenos(miGrupo);
    if (!ajenos.length) {
      fs.writeFileSync(miEntrada, JSON.stringify({ pid: process.pid, grupo: miGrupo, que, desde: Date.now() }));
      // Carrera: dos grupos pueden entrar a la vez. Se re-mira y cede quien llegó después.
      await dormir(150);
      const miReserva = JSON.parse(fs.readFileSync(miEntrada, 'utf8'));
      const rivales = titularesAjenos(miGrupo).filter((titular) => titular.desde < miReserva.desde
        || (titular.desde === miReserva.desde && titular.pid < process.pid));
      if (!rivales.length) break;
      liberar();
    }
    if (Date.now() - ultimoAviso > 30000) {
      const primero = ajenos[0] || { que: '?', desde: Date.now() };
      const minutos = ((Date.now() - primero.desde) / 60000).toFixed(1);
      console.log(`  ⏳ turno ocupado por otra sesión: "${primero.que}" (lleva ${minutos} min; espero desde hace ${((Date.now() - inicioDeEspera) / 60000).toFixed(1)} min)`);
      ultimoAviso = Date.now();
    }
    await dormir(2000);
  }
}

let huellaMemo = null;
/** Huella del código que suena: contenido de src/, app.js e index.html (con o sin commit). */
function huellaDelCodigo() {
  if (huellaMemo) return huellaMemo;
  const resumen = createHash('sha1');
  const ficheros = [...new Set(execFileSync('git', ['ls-files', 'src', 'app.js', 'index.html'], { cwd: RAIZ }).toString().split('\n')
    // Los archivos aún sin `git add` también suenan (2026-11-03): sin ellos, editar un módulo nuevo no cambiaba la huella y
    // el registro o la caché devolvían lo hecho con la versión anterior. El arnés lo corrigió el 10-09; aquí faltaba.
    .concat(execFileSync('git', ['ls-files', '--others', '--exclude-standard', '--', 'src'], { cwd: RAIZ }).toString().split('\n')))]
    .filter(Boolean).sort();
  for (const relativo of ficheros) {
    try { resumen.update(relativo).update(fs.readFileSync(path.join(RAIZ, relativo))); } catch (error) { /* borrado */ }
  }
  huellaMemo = resumen.digest('hex').slice(0, 12);
  return huellaMemo;
}

function commitActual() {
  try {
    const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: RAIZ }).toString().trim();
    const sucio = execFileSync('git', ['status', '--porcelain', 'src', 'app.js', 'index.html'], { cwd: RAIZ }).toString().trim() !== '';
    return sucio ? `${commit}+sin-commit` : commit;
  } catch (error) { return '?'; }
}

/** Clave de la PREGUNTA: herramienta + argumentos normalizados (sin los que no cambian el resultado). */
function claveDePregunta(herramienta, argumentos) {
  const relevantes = argumentos.filter((argumento) => !/^--(json|repetir|paralelo=|sin-cache)/.test(argumento)).sort();
  return createHash('sha1').update(JSON.stringify([herramienta, relevantes])).digest('hex').slice(0, 12);
}

function registrar(herramienta, argumentos, resultado) {
  try {
    fs.mkdirSync(path.dirname(REGISTRO), { recursive: true });
    fs.appendFileSync(REGISTRO, JSON.stringify({
      fecha: new Date().toISOString(), herramienta, argumentos,
      pregunta: claveDePregunta(herramienta, argumentos), codigo: huellaDelCodigo(), commit: commitActual(), resultado,
    }) + '\n');
  } catch (error) { console.error('  (no se pudo anotar en el registro:', error.message, ')'); }
}

function leerRegistro() {
  try {
    return fs.readFileSync(REGISTRO, 'utf8').split('\n').filter(Boolean).map((linea) => {
      try { return JSON.parse(linea); } catch (error) { return null; }
    }).filter(Boolean);
  } catch (error) { return []; }
}

/** La misma pregunta ya contestada sobre este mismo código (la más reciente), o null. */
function buscarEnRegistro(herramienta, argumentos) {
  const pregunta = claveDePregunta(herramienta, argumentos);
  const codigo = huellaDelCodigo();
  const iguales = leerRegistro().filter((entrada) => entrada.pregunta === pregunta && entrada.codigo === codigo);
  return iguales.length ? iguales[iguales.length - 1] : null;
}

module.exports = { esperarTurno, huellaDelCodigo, commitActual, registrar, leerRegistro, buscarEnRegistro, claveDePregunta, REGISTRO };
